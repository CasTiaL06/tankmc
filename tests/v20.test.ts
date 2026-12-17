import assert from 'assert'; import { createHash } from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as ic from '@E/imgcache.ts'
import * as ft from '@E/featured.ts'
import * as rl from '@E/runlock.ts'
import * as mi from '@E/modinstall.ts'
import * as perf from '@E/perf.ts'
import * as st from '@E/settings.ts'
import { ApiError } from '@E/modrinth.ts'
import { homeLayout } from '@RU/src/lib/homeLayout.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'v20-'))
// ---- görsel önbelleği
const png = (extra = 0) => { const b = Buffer.alloc(40 + extra); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); return b }
const U = 'https://cdn.modrinth.com/data/abc/icon.png'
let calls = 0; const good: ic.Fetcher = async () => { calls++; await new Promise(r => setTimeout(r, 15)); return { status: 200, buf: png() } }
const base = tmp()
assert.equal(await ic.get(base, 'https://evil.example/a.png', good), null); assert.equal(await ic.get(base, 'http://cdn.modrinth.com/a.png', good), null); assert.equal(await ic.get(base, 'https://user:pw@cdn.modrinth.com/a.png', good), null); assert.equal(calls, 0, 'izinli olmayan adreste ağ çağrısı yok')
const d1 = await ic.get(base, U, good); assert.match(d1!, /^data:image\/png;base64,/); assert.equal(calls, 1)
assert.equal(await ic.get(base, U, good), d1); assert.equal(calls, 1, 'önbellekten (ağ yok)')
const all = await Promise.all(Array.from({ length: 6 }, () => ic.get(base, 'https://cdn.modrinth.com/b.png', good))); assert(all.every(x => x === all[0]) && all[0]); assert.equal(calls, 2, 'eşzamanlı aynı istekler tek indirme')
assert.deepEqual(await ic.getMany(base, [U, 'https://cdn.modrinth.com/yok.png'], good, false), { [U]: d1 }); assert.equal(calls, 2, 'fetchMissing=false ağa çıkmaz')
// yeniden başlatma: aynı dizinden okunur (yeni "süreç" = yeni önbellek örneği yok; yalnızca disk)
assert.equal(ic.readCached(base, U)!.data, d1)
const bad: ic.Fetcher[] = [async () => ({ status: 200, buf: Buffer.from('<html>görsel değil</html>'.padEnd(64, ' ')) }), async () => ({ status: 200, buf: png(ic.MAX_IMG) }), async () => ({ status: 404, buf: png() }), async () => { throw new Error('ağ yok') }]
for (const f of bad) assert.equal(await ic.get(tmp(), 'https://cdn.modrinth.com/c.png', f), null)
const f2 = ic.keyOf(U) + '.img', old = new Date(Date.now() - 10 * 86400_000); fs.utimesSync(path.join(base, 'img-cache', f2), old, old)
assert.equal(ic.readCached(base, U)!.fresh, false); assert.equal(await ic.get(base, U, bad[3]), d1, 'çevrimdışı: bayat kopya kullanılır'); assert.equal(await ic.get(base, U, bad[0]), d1, 'bozuk yanıt mevcut kopyayı bozmaz'); assert.equal(ic.readCached(base, U)!.data, d1)
const hard = new Date(Date.now() - 40 * 86400_000); fs.utimesSync(path.join(base, 'img-cache', f2), hard, hard); assert.equal(ic.readCached(base, U), null, '30 günden eski kopya kullanılmaz')
const pb = tmp(); for (let i = 0; i < 8; i++) { await ic.get(pb, `https://cdn.modrinth.com/p${i}.png`, async () => ({ status: 200, buf: png(i) })); fs.utimesSync(path.join(pb, 'img-cache', ic.keyOf(`https://cdn.modrinth.com/p${i}.png`) + '.img'), new Date(Date.now() - (10 - i) * 60_000), new Date(Date.now() - (10 - i) * 60_000)) }
ic.prune(pb, Date.now(), 3); assert.equal(fs.readdirSync(path.join(pb, 'img-cache')).length, 3); assert(ic.readCached(pb, 'https://cdn.modrinth.com/p7.png') && !ic.readCached(pb, 'https://cdn.modrinth.com/p0.png'))
ok('görsel önbelleği: yalnızca Modrinth CDN/https; ilk indirme → önbellek (ağ yok) → yeniden başlatmada diskten; eşzamanlı istekler birleşir; bozuk/devasa/HTML/404/ağ hatası mevcut kopyayı bozmaz, çevrimdışıyken bayat kopya kullanılır; 30 günden eski kullanılmaz; dosya sayısı sınırında en eskiler silinir')
// ---- öne çıkan liste kalıcılığı
const fd = tmp(), mk = (id: string, extra: any = {}) => ({ id, slug: id, title: 'Mod ' + id, desc: 'd', icon: 'https://cdn.modrinth.com/i.png', author: 'a', downloads: 5, follows: 2, cats: ['optimization'], loaders: ['fabric'], cover: null, updated: '2026-01-01', type: 'mod', ...extra })
assert.equal(ft.load(fd), null); const saved = ft.save(fd, [mk('AAAAAAAA'), mk('BBBBBBBB', { icon: 'https://evil.example/i.png', cover: 'javascript:x' }), { id: '../x', title: 'k' }, null, mk('CCCCCCCC')])
assert.equal(saved.length, 3); assert.equal(saved[1].icon, null); assert.equal(saved[1].cover, null); assert.equal(ft.load(fd)!.hits.length, 3); assert.equal(ft.load(fd, Date.now() + 20 * 86400_000), null)
assert.equal(ft.needsRefresh(null), true); assert.equal(ft.needsRefresh(Date.now() - 60_000), false); assert.equal(ft.needsRefresh(Date.now() - 2 * 3600_000), true); fs.writeFileSync(path.join(fd, 'featured.json'), '{bozuk'); assert.equal(ft.load(fd), null)
ok('öne çıkan liste: diske kaydedilir ve yeniden başlatmada okunur; geçersiz kayıtlar/adresler ayıklanır; 14 günden eski kullanılmaz; 30 dk sonra arka planda yenilenir')
// ---- çalışma kilidi
rl.clearActive(); rl.assertFree('p1'); rl.setActive('p1'); assert.throws(() => rl.assertFree('p1'), /oyun/i); rl.assertFree('p2'); rl.clearActive(); rl.setActive(null); rl.assertFree('p1'); rl.clearActive(); rl.assertFree('p1')
ok('çalışma kilidi: oyun o profil için çalışırken engellenir; başka profil ve profilsiz (Vanilla) başlatma etkilemez; oyun bitince açılır')
// ---- ana sayfa düzeni ve ayar geçişi
assert.deepEqual([homeLayout(true, true), homeLayout(true, false), homeLayout(false, true), homeLayout(false, false)], [{ rail: true, news: true, ups: true }, { rail: true, news: true, ups: false }, { rail: true, news: false, ups: true }, { rail: false, news: false, ups: false }])
assert.equal(st.sanitize({}).homeNews, true); assert.equal(st.sanitize({ ramMb: 8192 }).homeUpdates, true); assert.deepEqual([st.sanitize({ homeNews: false }).homeNews, st.sanitize({ homeNews: false }).homeUpdates, st.sanitize({ homeUpdates: false }).homeNews, st.sanitize({ homeUpdates: 'hayır' }).homeUpdates], [false, true, true, true])
const sd = tmp(); fs.writeFileSync(path.join(sd, 'settings.json'), JSON.stringify({ ramMb: 8192, uiScale: 100 })); const mig = st.sanitize(st.load(sd)); assert.deepEqual([mig.homeNews, mig.homeUpdates, mig.ramMb, mig.uiScale], [true, true, 8192, 100])
st.save(sd, { ...mig, homeNews: false }); const re = st.sanitize(st.load(sd)); assert.deepEqual([re.homeNews, re.homeUpdates, re.ramMb], [false, true, 8192])
ok('ana sayfa düzeni: 4 kombinasyon (ikisi kapalıysa sağ sütun yok); eski ayar dosyaları kendiliğinden “açık” varsayılanıyla taşınır ve diğer ayarlar korunur; seçim kalıcıdır')
// ---- tanılama: güncelleme sonrası açılış
assert.deepEqual([perf.classify(null, 1, undefined, '0.2.0'), perf.classify(5, 1, '0.1.9', '0.2.0'), perf.classify(5, 9, '0.2.0', '0.2.0'), perf.classify(5, 1, '0.2.0', '0.2.0'), perf.classify(5, null, '0.2.0', '0.2.0')], ['first', 'after-update', 'after-reboot', 'normal', 'unknown'])
ok('tanılama: ilk > güncelleme sonrası > yeniden başlatma sonrası > normal önceliği; belirlenemeyen tür “unknown”')
// ---- CSS çakışması (üst çubuktaki gri şerit): .sp düzen aralayıcıdır; pill stilleri yalnızca .sst içinde
const css = fs.readFileSync('@R/src/styles.css', 'utf8'), pills = css.slice(css.indexOf('/* Sunucu kartları */'))
const bare = [...pills.matchAll(/(^|[\n,}])\s*(\.sp)(?![\w-])/g)].length; assert.equal(bare, 0, 'kapsamsız .sp kuralı kalmamalı')
const top = fs.readFileSync('@R/src/components/TopBar.tsx', 'utf8'); assert(/className="sp"/.test(top) && /\.sp\s*\{\s*flex:\s*1/.test(css))
ok('üst çubuk gri şerit hatası: .sp (flex aralayıcı) ile sunucu “pill” stili çakışıyordu; pill stilleri artık yalnızca .sst içinde')
// ---- Mod güncelleme / sürüm değiştirme
const sha = (b: Buffer) => createHash('sha512').update(b).digest('hex'), B = (s: string) => Buffer.from(s), CU = (x: string) => 'https://cdn.modrinth.com/' + x
const db: Record<string, any> = {}, bytes: Record<string, Buffer> = {}; let apiDown = false, apiCalls = 0
const api = { async getJson(p: string, q?: any) { apiCalls++; if (apiDown) throw new ApiError('Modrinth’e ulaşılamadı', 'network'); const k = q ? p + '?' + Object.keys(q).sort().map(x => `${x}=${q[x]}`).join('&') : p; if (!(k in db)) throw new Error('404 ' + k); return db[k] }, async getBytes(u: string) { if (!(u in bytes)) throw new Error('Ağ kesildi'); return bytes[u] } }
const vk = (pid: string, mc = '1.21.4', ld = 'fabric') => `/project/${pid}/version?game_versions=["${mc}"]&loaders=["${ld}"]`
let day = 0
const V = (pid: string, num: string, o: any = {}) => { const b = B(pid + num); const url = CU(pid + num + '.jar'); if (!o.noBytes) bytes[url] = o.bytes ?? b; const v = { id: pid + '-' + num.replace(/\./g, ''), project_id: pid, version_number: num, version_type: o.type ?? 'release', date_published: o.date ?? new Date(Date.UTC(2026, 0, 1 + ++day)).toISOString(), game_versions: o.mc ?? ['1.21.4'], loaders: o.loaders ?? ['fabric'], files: [{ primary: true, filename: `${pid}-${num.replace(/\./g, '')}.jar`, url, hashes: { sha512: o.badHash ? 'yanlis' : sha(b) }, size: b.length }], dependencies: (o.deps ?? []).map(([p, t]: [string, string]) => ({ project_id: p, dependency_type: t })) }; db['/version/' + v.id] = v; return v }
const reg = (pid: string, vs: any[]) => { db['/project/' + pid] = { title: 'Mod ' + pid }; db[vk(pid)] = vs.filter(v => v.game_versions.includes('1.21.4') && v.loaders.includes('fabric')).sort((a, b) => Date.parse(b.date_published) - Date.parse(a.date_published)) }
// pickUpdate politikası
const mk2 = (id: string, type: string, d: string) => ({ id, version_type: type, date_published: d, files: [1] })
const r10 = mk2('r1', 'release', '2026-01-01'), r20 = mk2('r2', 'release', '2026-03-01'), b15 = mk2('b1', 'beta', '2026-02-01'), b25 = mk2('b2', 'beta', '2026-04-01'), a30 = mk2('a1', 'alpha', '2026-05-01')
assert.equal(mi.pickUpdate([r20, b25, a30, r10], r10).latest.id, 'r2', 'kararlı kullanıcıya beta/alpha dayatılmaz'); assert.equal(mi.pickUpdate([b25, r20, b15], b15).latest.id, 'b2'); assert.equal(mi.pickUpdate([a30, b25, r20], r10).latest.id, 'r2'); assert.equal(mi.pickUpdate([a30, b25, r20], mk2('a0', 'alpha', '2026-01-02')).latest.id, 'a1')
assert.equal(mi.pickUpdate([r20, r10], r20).status, 'current'); assert.equal(mi.pickUpdate([r10], r20).status, 'current', 'daha eski tarihli sürüm “güncelleme” sayılmaz'); assert.equal(mi.pickUpdate([], r10).status, 'none'); assert.equal(mi.pickUpdate([r20], null).status, 'unverified'); assert.equal(mi.pickUpdate([r20], { id: 'x', version_type: 'release' }).status, 'unverified')
ok('güncelleme önerisi: yalnızca uyumlu listeden, kurulandan yeni tarihli ve tür politikasına uygun (kararlı→yalnızca kararlı); tarihi bilinmeyen kurulu sürümde “doğrulanamadı”; uyumlu sürüm yoksa “bulunamadı”')
const root = tmp(), c = { root, api }, D = (id: string) => path.join(root, 'instances', id, 'mods'), files = (id: string) => (fs.existsSync(D(id)) ? fs.readdirSync(D(id)) : []).sort()
reg('LIBLIBLI', [V('LIBLIBLI', '1.0')]); reg('MODUPDAT', [V('MODUPDAT', '1.0'), V('MODUPDAT', '2.0', { deps: [['LIBLIBLI', 'required']] }), V('MODUPDAT', '3.0b', { type: 'beta' })])
const ins = (await mi.createInstance(c, 'T', '1.21.4', 'fabric')).instance
await mi.installMod(c, ins.id, 'MODUPDAT', 'MODUPDAT-10'); assert.deepEqual(files(ins.id), ['MODUPDAT-10.jar'])
const c1 = await mi.checkOne(c, ins.id, 'MODUPDAT') as any; assert.equal(c1.status, 'update'); assert.equal(c1.latest.number, '2.0', 'kararlı sürüm; beta 3.0b önerilmez'); assert.deepEqual(c1.missingDeps.map((d: any) => d.projectId), ['LIBLIBLI'])
await mi.toggleMod(c, ins.id, 'MODUPDAT') // devre dışı: durum korunmalı
const up = await mi.changeVersion(c, ins.id, 'MODUPDAT'); assert.deepEqual([up.from, up.to, up.installedDeps], ['1.0', '2.0', ['Mod LIBLIBLI']]); assert.deepEqual(files(ins.id), ['LIBLIBLI-10.jar', 'MODUPDAT-20.jar.disabled'])
let cur = mi.loadAll(c)[0], mu = cur.mods.find(m => m.projectId === 'MODUPDAT')!; assert.deepEqual([mu.version, mu.enabled, mu.needs], ['2.0', false, ['LIBLIBLI']]); assert.equal((await mi.checkOne(c, ins.id, 'MODUPDAT') as any).status, 'current')
ok('güncelleme: önce doğrulanır, eksik zorunlu bağımlılık kurulur, eski dosya kaldırılır, devre dışı durumu (.disabled) korunur, kayıt (sürüm, needs) güncellenir')
const snap = () => JSON.stringify([files(ins.id), mi.loadAll(c)[0].mods.map(m => [m.projectId, m.version, m.file, m.enabled])])
const s0 = snap()
reg('MODUPDAT', [...db[vk('MODUPDAT')], V('MODUPDAT', '4.0', { badHash: true }), V('MODUPDAT', '5.0', { deps: [['NOCOMPAT', 'required']] }), V('MODUPDAT', '6.0', { mc: ['1.20.1'] }), V('MODUPDAT', '7.0', { loaders: ['forge'] }), V('MODUPDAT', '8.0', { noBytes: true }), V('MODUPDAT', '9.0', { deps: [['LIBBROKE', 'required']] })])
reg('NOCOMPAT', [V('NOCOMPAT', '1.0', { mc: ['1.20.1'] })]); reg('LIBBROKE', [V('LIBBROKE', '1.0', { noBytes: true })])
for (const [v, re] of [['MODUPDAT-40', /doğrulanamadı/], ['MODUPDAT-50', /uyumlu değil/], ['MODUPDAT-60', /uyumlu değil/], ['MODUPDAT-70', /uyumlu değil/], ['MODUPDAT-80', /Ağ kesildi/], ['MODUPDAT-90', /Ağ kesildi/], ['MODUPDAT-20', /zaten kurulu/], ['MODUPDAT-yok', /404/], ['../x', /Geçersiz/]] as const) { await rejects(mi.changeVersion(c, ins.id, 'MODUPDAT', v), re); assert.equal(snap(), s0, `${v}: hiçbir şey değişmemeli`) }
assert(!files(ins.id).some(f => /tc-(new|old)/.test(f)))
ok('başarısız sürüm değiştirme (bozuk özet, uyumsuz bağımlılık, farklı Minecraft/yükleyici, ağ kesilmesi, bağımlılık indirilemedi, aynı sürüm, geçersiz kimlik): eski çalışan sürüm ve kayıtlar aynen kalır, yarım dosya bırakılmaz')
const dg = await mi.changeVersion(c, ins.id, 'MODUPDAT', 'MODUPDAT-10'); assert.equal(dg.to, '1.0'); assert(files(ins.id).includes('MODUPDAT-10.jar.disabled') && !files(ins.id).some(f => f.startsWith('MODUPDAT-20')))
ok('eski uyumlu sürüme geçiş desteklenir (devre dışı durumu korunur)')
reg('INCOMPAT', [V('INCOMPAT', '1.0')]); reg('MODINCOM', [V('MODINCOM', '1.0'), V('MODINCOM', '2.0', { deps: [['INCOMPAT', 'incompatible']] })]); await mi.installMod(c, ins.id, 'MODINCOM', 'MODINCOM-10'); await mi.installMod(c, ins.id, 'INCOMPAT'); const s1 = snap()
await rejects(mi.changeVersion(c, ins.id, 'MODINCOM', 'MODINCOM-20'), /çakışıyor/); assert.equal(snap(), s1)
cur = mi.loadAll(c)[0]; cur.mods.push({ projectId: 'file-abc123', versionId: '', title: 'Yerel', version: '', file: 'yerel.jar', icon: null, enabled: true, dep: false }); mi.commit(c, [cur]); fs.writeFileSync(path.join(D(ins.id), 'yerel.jar'), 'x')
await rejects(mi.changeVersion(c, ins.id, 'file-abc123'), /eşleşmediği/); assert.equal((await mi.checkOne(c, ins.id, 'file-abc123') as any).status, 'unverified')
ok('çakışan (uyumsuz işaretli) kurulu mod varsa sürüm değiştirilmez; yerel/tanımlanamayan modda güncelleme ve sürüm değiştirme kapalı, kontrol “doğrulanamadı”')
apiDown = true; const ce = await mi.checkOne(c, ins.id, 'MODUPDAT') as any; assert.equal(ce.status, 'error'); assert.equal(ce.kind, 'network'); apiDown = false
ok('API hatası “güncel” sayılmaz: durum “error” (ağ/hata türüyle) döner')
// ---- eski kayıtlar: zorunlu bağımlılık bilgisinin tamamlanması
const c2 = { root: tmp(), api }, i2 = (await mi.createInstance(c2, 'Eski', '1.21.4', 'fabric')).instance
const L2 = mi.loadAll(c2), rec = (pid: string, vid: string, extra: any = {}) => ({ projectId: pid, versionId: vid, title: pid, version: '1', file: pid + '.jar', icon: null, enabled: true, dep: false, ...extra })
L2[0].mods.push(rec('MODUPDAT', 'MODUPDAT-20'), rec('LIBLIBLI', 'LIBLIBLI-10', { dep: true }), rec('MODINCOM', 'MODINCOM-10'), rec('file-zz', ''), rec('NOTFOUND', 'NOTFOUND-1')); mi.commit(c2, L2)
db['/versions?ids=["MODUPDAT-20","LIBLIBLI-10","MODINCOM-10","NOTFOUND-1"]'] = [db['/version/MODUPDAT-20'], db['/version/LIBLIBLI-10'], db['/version/MODINCOM-10']]
const bf = await mi.backfillNeeds(c2, i2.id); assert.deepEqual([bf.filled, bf.failed, bf.unknown], [3, 1, 1]); const m2 = mi.loadAll(c2)[0].mods; assert.deepEqual(m2.find(m => m.projectId === 'MODUPDAT')!.needs, ['LIBLIBLI']); assert.deepEqual(m2.find(m => m.projectId === 'LIBLIBLI')!.needs, []); assert.equal(m2.find(m => m.projectId === 'NOTFOUND')!.needs, undefined); assert.equal(m2.find(m => m.projectId === 'file-zz')!.needs, undefined)
const before = apiCalls; const bf2 = await mi.backfillNeeds(c2, i2.id); assert.equal(bf2.filled, 0); assert(apiCalls - before <= 1, 'yalnızca bilinmeyenler sorgulanır')
assert.deepEqual(mi.dependentsOf(mi.loadAll(c2)[0], 'LIBLIBLI'), ['MODUPDAT'])
const c3 = { root: tmp(), api: { ...api, getJson: async () => { throw new ApiError('x', 'network') } } }; const i3 = (await mi.createInstance(c3, 'O', '1.21.4', 'fabric')).instance; const L3 = mi.loadAll(c3); L3[0].mods.push(rec('MODUPDAT', 'MODUPDAT-20')); mi.commit(c3, L3)
const bf3 = await mi.backfillNeeds(c3, i3.id); assert.deepEqual([bf3.filled, bf3.failed], [0, 1]); assert.equal(mi.loadAll(c3)[0].mods[0].needs, undefined, 'alınamayan bilgi “bağımlılık yok” sayılmaz')
ok('eski kayıtlar: zorunlu bağımlılıklar projeden DOĞRULANARAK tamamlanır (eşleşmeyen/yerel/alınamayan “bilinmiyor” kalır), ikinci çalıştırmada yeniden sorgulanmaz, API hatasında “bağımlılık yok” varsayılmaz')
{ // kurulu dosya boyutu ve proje sahibi
  const cc = { root: tmp(), api }, ii = (await mi.createInstance(cc, 'S', '1.21.4', 'fabric')).instance
  reg('SIZESIZE', [V('SIZESIZE', '1.0')]); await mi.installMod(cc, ii.id, 'SIZESIZE'); assert.equal(mi.modFileSize(cc, ii.id, 'SIZESIZE'), 'SIZESIZE1.0'.length)
  await mi.toggleMod(cc, ii.id, 'SIZESIZE'); assert.equal(mi.modFileSize(cc, ii.id, 'SIZESIZE'), 'SIZESIZE1.0'.length, 'devre dışıyken de boyut okunur'); fs.rmSync(path.join(cc.root, 'instances', ii.id, 'mods', 'SIZESIZE-10.jar.disabled')); assert.equal(mi.modFileSize(cc, ii.id, 'SIZESIZE'), null)
  const { projectDetail } = await import('@E/modrinth.ts'), pd = await projectDetail('AUTHAUTH', (async (p: string) => p.endsWith('/members') ? [{ role: 'Member', user: { username: 'uye' } }, { role: 'Owner', user: { username: 'sahip' } }] : p.endsWith('/version') ? [] : { id: 'AUTHAUTH', title: 'T' }) as any)
  assert.equal(pd.project.author, 'sahip'); assert.equal((await projectDetail('AUTHAUTH', (async (p: string) => { if (p.endsWith('/members')) throw new Error('404'); return p.endsWith('/version') ? [] : { id: 'AUTHAUTH', title: 'T' } }) as any)).project.author, '')
  ok('kurulu mod dosya boyutu (etkin/devre dışı/yok) ve proje sahibi (Owner; alınamazsa boş, uydurma yok)')
}
