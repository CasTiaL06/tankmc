import assert from 'assert'; import { createHash } from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as mr from '@E/modrinth.ts'
import * as mi from '@E/modinstall.ts'
import * as jd from '@E/javadetect.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
// ---- Sodium benzeri: 260 sürüm; 1.21.4 Fabric sürümleri listenin 100. kaydından çok sonra (gerçek hatanın aynısı)
const mkVer = (i: number, mc: string[], loaders: string[]) => ({ id: 'V' + String(i).padStart(4, '0'), project_id: 'SODIUM01', version_number: `0.${300 - i}.0`, version_type: i % 7 === 0 ? 'beta' : 'release', name: 'Sodium', date_published: '2025-01-01T00:00:00Z', downloads: 5, changelog: 'not ' + i, game_versions: mc, loaders, files: [{ primary: true, filename: `sodium-${i}.jar`, url: 'https://cdn.modrinth.com/x.jar', hashes: { sha1: 'a' } }], dependencies: [] })
const SOD = Array.from({ length: 260 }, (_, i) => i < 130 ? mkVer(i, i < 60 ? ['26.2', '26.1'] : ['1.21.8', '1.21.7'], ['fabric', 'neoforge']) : i < 140 ? mkVer(i, ['1.21.4'], i % 2 ? ['fabric'] : ['neoforge']) : mkVer(i, ['1.20.1'], ['fabric', 'forge']))
const filt = (list: any[], q: Record<string, string>) => list.filter(v => (!q.game_versions || JSON.parse(q.game_versions).some((g: string) => v.game_versions.includes(g))) && (!q.loaders || JSON.parse(q.loaders).some((l: string) => v.loaders.includes(l))))
const api = async (p: string, q: Record<string, string> = {}) => p === '/project/SODIUM01/version' ? filt(SOD, q) : p === '/project/SODIUM01' ? { id: 'SODIUM01', title: 'Sodium', license: { id: 'LicenseRef-Polyform-Shield-1.0.0', name: '' }, body: 'x', source_url: 'https://github.com/CaffeineMC/sodium', issues_url: 'https://evil.example/x', game_versions: ['1.21.4'] } : (() => { throw new Error('404 ' + p) })()
const det = await mr.projectDetail('SODIUM01', api as any)
assert.equal(det.project.versions.length, 260); assert.equal(det.project.license, 'Polyform Shield 1.0.0'); assert.deepEqual(det.project.links.map(l => l.label), ['Kaynak kodu']); assert(det.project.versions[0].changelog && !det.project.versions[100].changelog)
const cv = await mr.compatVersions({ pid: 'SODIUM01', kind: 'mod', mc: '1.21.4', loader: 'fabric' }, api as any)
assert.equal(cv.total, 5); assert(cv.versions.every(v => v.mc.includes('1.21.4') && v.loaders.includes('fabric'))); assert(cv.recommended && cv.versions.some(v => v.id === cv.recommended))
assert(!det.project.versions.slice(0, 100).some(v => v.mc.includes('1.21.4')), 'varsayım: uyumlu sürümler ilk 100 kayıtta yok')
ok('REGRESYON — Sodium: ilk 100 kayıtta 1.21.4 Fabric sürümü yok; yine de sunucu tarafı süzgeçle 5 uyumlu sürüm bulunur, ayrıntı artık 260 sürümün tamamını döndürür')
const lenient = async (p: string) => p.endsWith('/version') ? SOD : api(p) // API süzgeçleri yok sayarsa bile yerel doğrulama yanlış sürümü elemeli
const cv2 = await mr.compatVersions({ pid: 'SODIUM01', kind: 'mod', mc: '1.21.4', loader: 'fabric' }, lenient as any); assert.equal(cv2.total, 5)
const none = await mr.compatVersions({ pid: 'SODIUM01', kind: 'mod', mc: '1.16.5', loader: 'fabric' }, api as any); assert.deepEqual([none.total, none.versions.length, none.recommended], [0, 0, null])
const rp = await mr.compatVersions({ pid: 'SODIUM01', kind: 'shader', mc: '1.20.1' }, api as any); assert.equal(rp.total, 120)
await rejects(mr.compatVersions({ pid: '../x', kind: 'mod', mc: '1.21.4' }, api as any), /Geçersiz/); await rejects(mr.compatVersions({ pid: 'SODIUM01', kind: 'mod', mc: '1.21.4;x/y', loader: 'fabric' }, api as any), /Geçersiz/); await rejects(mr.compatVersions({ pid: 'SODIUM01', kind: 'mod', mc: '1.21.4', loader: 'hack' }, api as any), /Geçersiz/)
ok('uyumluluk: API süzgeci yok sayılsa bile yerel doğrulama; gerçekten uyumsuzsa boş liste (hata değil); içerik türlerinde yükleyici aranmaz; geçersiz girdiler reddedilir')
// ---- kurulum arka uçta da doğrulanır: derindeki uyumlu sürüm kurulur, uyumsuz sürüm kimliği reddedilir
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rg-')), files: Record<string, Buffer> = {}
const jar = Buffer.from('jar'), sha = (b: Buffer) => createHash('sha512').update(b).digest('hex')
for (const v of SOD) { v.files[0].url = 'https://cdn.modrinth.com/' + v.id + '.jar'; (v.files[0] as any).hashes = { sha512: sha(jar) }; files[v.files[0].url] = jar }
const capi = { async getJson(p: string, q?: any) { if (p.startsWith('/version/')) { const v = SOD.find(x => x.id === p.slice(9)); if (!v) throw new Error('404'); return v } return api(p, q) }, async getBytes(u: string) { return files[u] } }
const c = { root, api: capi }, inst = (await mi.createInstance(c, 'T', '1.21.4', 'fabric')).instance
await rejects(mi.installMod(c, inst.id, 'SODIUM01', 'V0000'), /uyumlu değil/); await rejects(mi.installMod(c, inst.id, 'SODIUM01', 'V0134'), /uyumlu değil/) // 134 = neoforge sürümü
const r = await mi.installMod(c, inst.id, 'SODIUM01'); assert(r.instance.mods[0].file.startsWith('sodium-13')); assert.equal(fs.existsSync(path.join(root, 'instances', inst.id, 'mods', r.instance.mods[0].file)), true)
const again = await mi.installMod(c, inst.id, 'SODIUM01', 'V0131'); assert.deepEqual(again.installed, []); assert.equal(mi.loadAll(c)[0].mods.length, 1)
await mi.toggleMod(c, inst.id, 'SODIUM01'); assert(fs.existsSync(path.join(root, 'instances', inst.id, 'mods', r.instance.mods[0].file + '.disabled'))); await mi.toggleMod(c, inst.id, 'SODIUM01'); await mi.removeMod(c, inst.id, 'SODIUM01'); assert.equal(mi.loadAll(c)[0].mods.length, 0)
ok('arka uç: 1.21.4 Fabric profiline derindeki uyumlu Sodium sürümü kurulur; Minecraft/yükleyici uyumsuz sürüm kimlikleri reddedilir; etkinleştir/devre dışı/kaldır çalışır')
// ---- API hata sınıfları, tekrar deneme, birleştirme, önbellek
const realFetch = globalThis.fetch; let calls = 0
const resp = (status: number, body: any = {}, h: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: h })
try {
  globalThis.fetch = (async () => { calls++; throw new TypeError('fetch failed') }) as any
  let e: any = await mr.getJson('/project/NETFAIL01').catch(x => x); assert.equal(e.kind, 'network'); assert.match(e.message, /ulaşılamadı/); assert.equal(calls, 2)
  mr.clearApiCache(); calls = 0; globalThis.fetch = (async () => { calls++; return resp(404) }) as any
  e = await mr.getJson('/project/NOTFOUND1').catch(x => x); assert.equal(e.kind, 'notfound'); assert.equal(calls, 1)
  mr.clearApiCache(); calls = 0; globalThis.fetch = (async () => { calls++; return calls === 1 ? resp(500) : resp(200, { v: 1 }) }) as any
  assert.deepEqual(await mr.getJson('/project/FLAKY001'), { v: 1 }); assert.equal(calls, 2)
  mr.clearApiCache(); calls = 0; globalThis.fetch = (async () => { calls++; return calls === 1 ? resp(429, {}, { 'retry-after': '1' }) : resp(200, { ok: 1 }) }) as any
  const t0 = Date.now(); assert.deepEqual(await mr.getJson('/project/LIMITED01'), { ok: 1 }); assert(Date.now() - t0 >= 900, 'Retry-After beklenmeli'); assert.equal(calls, 2)
  mr.clearApiCache(); calls = 0; globalThis.fetch = (async () => { calls++; return resp(429, {}, { 'retry-after': '0' }) }) as any
  e = await mr.getJson('/project/LIMITED02').catch(x => x); assert.equal(e.kind, 'ratelimit')
  mr.clearApiCache(); calls = 0; globalThis.fetch = (async () => { calls++; await new Promise(r => setTimeout(r, 30)); return resp(200, { a: 1 }) }) as any
  const [x, y, z] = await Promise.all([mr.getJson('/search', { q: 'a' }), mr.getJson('/search', { q: 'a' }), mr.getJson('/search', { q: 'a' })]); assert.deepEqual([x, y, z], [{ a: 1 }, { a: 1 }, { a: 1 }]); assert.equal(calls, 1)
  await mr.getJson('/search', { q: 'a' }); assert.equal(calls, 1, 'önbellek'); await mr.getJson('/search', { q: 'b' }); assert.equal(calls, 2)
} finally { globalThis.fetch = realFetch; mr.clearApiCache() }
ok('API: ağ/bulunamadı/istek sınırı hataları ayrı sınıflarda; 5xx ve Retry-After ile yeniden deneme; eşzamanlı özdeş istekler tek istek; önbellek')
// ---- Java
assert.deepEqual(jd.parseJavaVersion('openjdk version "21.0.4" 2024-07-16 LTS\nOpenJDK Runtime Environment Temurin-21.0.4+7'), { major: 21, version: '21.0.4', vendor: 'Temurin' })
assert.equal(jd.parseJavaVersion('java version "1.8.0_391"\nJava(TM) SE Runtime Environment')!.major, 8); assert.equal(jd.parseJavaVersion('openjdk version "17.0.12" 2024\nOpenJDK Runtime Environment Microsoft-1')!.vendor, 'Microsoft'); assert.equal(jd.parseJavaVersion('openjdk version "25-ea"')!.major, 25)
assert.equal(jd.parseJavaVersion('hata'), null); assert.equal(jd.parseJavaVersion('version "abc"'), null)
const jr = fs.mkdtempSync(path.join(os.tmpdir(), 'jv-')), mkj = (rel: string) => { const f = path.join(jr, rel, 'bin', 'java.exe'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, ''); return f }
const j21 = mkj('Program Files/Eclipse Adoptium/jdk-21'), j17 = mkj('Program Files/Java/jdk-17'), jRt = mkj('rt/java-runtime-delta'), junk = mkj('Program Files/Java/bozuk')
const env = { ProgramFiles: path.join(jr, 'Program Files'), JAVA_HOME: path.dirname(path.dirname(j17)), PATH: '' } as any
const fake: jd.Probe = async exe => exe === junk ? null : { path: exe, major: exe === j21 ? 21 : exe === j17 ? 17 : 21, version: 'x', vendor: 'T' }
const found = await jd.detect(env, [path.join(jr, 'rt')], fake)
assert.equal(found.length, 3); assert.equal(found[0].major, 21); assert.equal(found[2].major, 17); assert(!found.some(j => j.path === junk))
assert.equal(jd.recommend(17, found)!.major, 17); assert.equal(jd.recommend(8, found)!.major, 17); assert.equal(jd.recommend(25, found), null); assert.deepEqual([jd.fit(21, 21), jd.fit(17, 21), jd.fit(25, 21)], ['ok', 'old', 'newer'])
assert.deepEqual(await jd.validate('C:\\x\\notjava.exe', fake), { ok: false, error: 'Seçilen dosya java.exe değil' }); assert.equal((await jd.validate(path.join(jr, 'yok', 'java.exe'), fake) as any).error, 'Dosya bulunamadı'); assert.equal((await jd.validate(junk, fake) as any).ok, false); assert.equal((await jd.validate(j21, fake)).ok, true)
ok('Java: sürüm ayrıştırma (1.8, 17, 21, 25-ea), aday yollar (JAVA_HOME, Program Files, TankClient çalışma ortamı), bozuk Java elenir, doğrulama, Minecraft’a göre öneri/uygunluk')
