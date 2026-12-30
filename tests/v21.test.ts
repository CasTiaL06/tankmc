import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as perf from '@E/perf.ts'
import { railFor, homeLayout } from '@RU/src/lib/homeLayout.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
// ---- sağ sütun: Duyurular / Son güncellenenler ayarları tüm sayfalarda geçerli
assert.deepEqual([railFor('home', true, true), railFor('home', true, false), railFor('home', false, true), railFor('home', false, false)], [{ show: true, news: true, ups: true }, { show: true, news: true, ups: false }, { show: true, news: false, ups: true }, { show: false, news: false, ups: false }])
assert.deepEqual([railFor('packs', true, true), railFor('packs', true, false), railFor('packs', false, true), railFor('packs', false, false)], [{ show: true, news: false, ups: true }, { show: false, news: false, ups: false }, { show: true, news: false, ups: true }, { show: false, news: false, ups: false }])
assert.equal(homeLayout(false, false).rail, false)
ok('sağ sütun: Mod Kütüphanesi’nde de “Son güncellenenler” kapalıysa sütun hiç oluşturulmaz (v0.2.0’da yalnızca ana sayfada geçerliydi); ana sayfada dört kombinasyon')
const rail = fs.readFileSync('@R/src/components/RightRail.tsx', 'utf8'); assert(!/Hızlı erişim|Oyun seninle daha güzel/.test(rail), 'mods sayfası sütununda dolgu paneller kalmamalı')
const app = fs.readFileSync('@R/src/App.tsx', 'utf8'); assert(/railFor\(/.test(app) && /rail\.show/.test(app))
ok('Mod Kütüphanesi sütunundaki dolgu paneller (Hızlı erişim, söz) kaldırıldı; App tek kaynaktan (railFor) karar verir')
// ---- Portable açılış ölçümü
const T = 1_000_000
assert.deepEqual(perf.portableTimes(T - 9000, T - 2000, T + 600), { extract: 7000, launchTotal: 9600 })
assert.deepEqual(perf.portableTimes(T - 500, T - 600, T), { extract: 0, launchTotal: 500 })
for (const [b, c, nw] of [[null, T, T + 1], [T, null, T + 1], [T - 20 * 60_000, T, T + 1000], [T + 5000, T, T + 6000], [T - 1000, T + 9000, T + 1000], [NaN, T, T + 1]] as const) assert.equal(perf.portableTimes(b, c, nw), null, `${b}/${c}/${nw}`)
ok('portable çıkarma süresi: klasör oluşturma → süreç oluşturma farkı; eski klasör (10 dk+), negatif/tutarsız/eksik veride ölçüm kullanılmaz (uydurma değer yok)')
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'v21-'))
perf.addBoot(d, '0.2.1', 0, { interactive: 800, portableExtract: 7000, launchTotal: 9000 }, 1_000_000, 'portable'); perf.addBoot(d, '0.2.1', 0, { interactive: 700, portableExtract: 3000, launchTotal: 5000 }, 1_100_000, 'portable'); perf.addBoot(d, '0.2.1', 0, { interactive: 600 }, 1_200_000, 'installed')
const l = perf.loadBoots(d); assert.deepEqual(l.map(b => b.mode), ['portable', 'portable', 'installed']); const ms = perf.modeSummary(l); assert.deepEqual(ms, { portableN: 2, extractAvg: 5000, launchTotalAvg: 7000, launchTotalMax: 9000 })
assert.equal(perf.modeSummary(l.filter(b => b.mode === 'installed')).portableN, 0); fs.writeFileSync(path.join(d, 'boot-times.json'), JSON.stringify([{ at: 1, ver: 'x', type: 'normal', mode: 'saçma', stages: { interactive: 5 }, total: 5 }])); assert.equal(perf.loadBoots(d)[0].mode, undefined)
ok('açılış kaydı kurulum türünü (portable/kurulumlu) saklar; portable ortalama/en uzun hesaplanır; geçersiz tür yok sayılır')
// ---- paketleme yapılandırması (statik)
const pkg = JSON.parse(fs.readFileSync('@R/package.json', 'utf8')), b = pkg.build
assert.deepEqual(b.electronLanguages, ['tr', 'en-US']); assert.equal(b.portable.splashImage, 'build/splash.bmp'); assert(/nsis/.test(JSON.stringify(b)))
const bmp = fs.readFileSync('@R/build/splash.bmp'); assert.equal(bmp.toString('latin1', 0, 2), 'BM'); assert.equal(bmp.readUInt16LE(28), 24, '24 bit BMP'); assert.equal(bmp.readUInt32LE(30), 0, 'sıkıştırmasız'); assert(bmp.length < 600_000)
ok('paketleme: yalnızca tr/en-US Electron dilleri (daha az dosya = daha hızlı çıkarma/tarama), Portable açılış ekranı (24 bit sıkıştırmasız BMP), NSIS hedefi yerinde')
// ---- Kütüphane: genel Mod Kütüphanesi'ne yönlendirme yok
const lib = fs.readFileSync('@R/src/pages/Library.tsx', 'utf8'); assert(/const mods = \(i: Inst\) => \{ t\.selectProfile\(i\.id\); setModsFor\(i\.id\)/.test(lib)); assert(/<ProfileMods /.test(lib))
ok('Kütüphane → Mod yönetimi artık Kütüphane’den ayrılmadan profile özel pencereyi açar (yalnızca “Mod ekle” Mod Kütüphanesi’ne gider)')
import * as rlog from '@E/rlog.ts'
import * as ft from '@E/featured.ts'
{ // hata günlüğü ve atomik yazım
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-'))
  assert.equal(rlog.append(d, 'error', 'bir\u0000hata', 'at x:1'), true); assert.equal(rlog.append(d, 'saçma-tür', 'y', undefined), true)
  const t = fs.readFileSync(path.join(d, 'renderer.log'), 'utf8'); assert(/\[error\] birhata\nat x:1/.test(t) && !t.includes('\u0000'))
  assert(rlog.line('error', 'x'.repeat(5000), 'y'.repeat(9000)).length < 2100, 'ileti ve iz sınırlı')
  const big = path.join(d, 'renderer.log'); fs.writeFileSync(big, 'a'.repeat(rlog.MAX + 10)); rlog.append(d, 'error', 'yeni', ''); assert(fs.existsSync(big + '.old') && fs.statSync(big).size < 500)
  const fd = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-')); ft.save(fd, [{ id: 'ABCDEFGH', title: 'T' }]); assert(!fs.readdirSync(fd).some(f => f.endsWith('.tmp')), 'atomik yazım artık dosya bırakmaz')
  const main = fs.readFileSync('@R/electron/main.ts', 'utf8'); assert(/requestSingleInstanceLock\(\)/.test(main) && /second-instance/.test(main) && /if \(!single\) return/.test(main))
  const app = fs.readFileSync('@R/src/App.tsx', 'utf8'); assert(/<ErrorBoundary key=\{page\}/.test(app))
  ok('dayanıklılık: arayüz hata günlüğü (sınırlı boyut, kontrol karakterleri temizlenir, dönüşümlü), JSON yazımları atomik, tek örnek kilidi (ikinci başlatma mevcut pencereyi öne getirir), sayfa hata sınırı')
}
