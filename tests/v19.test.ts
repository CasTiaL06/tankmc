import assert from 'assert'; import { createHash } from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as si from '@E/srvicons.ts'
import * as vm from '@E/vermgr.ts'
import { javaCheck } from '@E/javacheck.ts'
import * as perf from '@E/perf.ts'
import * as mi from '@E/modinstall.ts'
import { parseServerVersion, compatWith } from '@RU/src/lib/srvver.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'v19-'))
// ---- sunucu ikonu önbelleği
const png = (w = 64, extra = 0) => { const b = Buffer.alloc(33 + extra); b.writeUInt32BE(0x89504e47, 0); b.writeUInt32BE(0x0d0a1a0a, 4); b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(w, 20); return 'data:image/png;base64,' + b.toString('base64') }
const base = tmp(), key = si.iconKey('Play.Example.com', null)
assert.equal(key, si.iconKey('play.example.com', 25565)); assert.notEqual(key, si.iconKey('play.example.com', 25566)); assert.match(key, /^[0-9a-f]{24}$/)
assert.equal(si.loadIcon(base, key), null); assert.equal(si.saveIcon(base, key, png()), true); assert.equal(si.loadIcon(base, key), png()); assert.equal(si.saveIcon(base, key, png()), false, 'değişmeyen ikon yeniden yazılmaz')
for (const bad of [undefined, 'data:image/jpeg;base64,AAAA', 'data:image/png;base64,@@@@', png(64, 60000), 'data:image/png;base64,' + Buffer.from('PNG değil ama uzun metin burada .........').toString('base64'), png(7), png(300)]) assert.equal(si.parseFavicon(bad), null, String(bad).slice(0, 40))
assert.equal(si.saveIcon(base, '../evil', png()), false); assert.equal(si.loadIcon(base, '../../x'), null); assert.equal(si.saveIcon(base, key, 'bozuk'), false); assert.equal(si.loadIcon(base, key), png(), 'bozuk veri mevcut ikonu silmez')
fs.writeFileSync(path.join(base, 'server-icons', key + '.png'), 'bozuk dosya'); assert.equal(si.loadIcon(base, key), null)
si.saveIcon(base, key, png()); si.removeIcon(base, key); assert.equal(si.loadIcon(base, key), null)
for (let i = 0; i < 12; i++) { const k = si.iconKey('h' + i + '.example.com', null); si.saveIcon(base, k, png(64, i)); fs.utimesSync(path.join(base, 'server-icons', k + '.png'), new Date(2020, 0, 1 + i), new Date(2020, 0, 1 + i)) }
si.prune(base, 5, 1e9); assert.equal(fs.readdirSync(path.join(base, 'server-icons')).length, 5); assert(si.loadIcon(base, si.iconKey('h11.example.com', null))); assert.equal(si.loadIcon(base, si.iconKey('h0.example.com', null)), null)
ok('sunucu ikon önbelleği: yalnızca küçük kare gerçek PNG; bozuk/devasa/PNG olmayan veri ve geçersiz anahtar reddedilir; bozuk veri mevcut ikonu silmez; değişmeyen ikon yeniden yazılmaz; sayı sınırında en eskiler silinir')
// ---- sunucu sürümü ve uyumluluk
const C = (t: string, s: string) => compatWith(t, parseServerVersion(s))
assert.deepEqual(parseServerVersion('AesirVelocity 1.13-26.2'), { kind: 'range', min: [1, 13], max: [26, 2] })
for (const [t, s, e] of [['1.21.4', 'AesirVelocity 1.13-26.2', 'yes'], ['26.2', 'AesirVelocity 1.13-26.2', 'yes'], ['26.4', 'AesirVelocity 1.13-26.2', 'no'], ['1.8.9', 'AesirVelocity 1.13-26.2', 'no'], ['1.21.4', 'Velocity 1.7.2-1.21.4', 'yes'], ['1.21.5', 'Velocity 1.7.2-1.21.4', 'no'],
  ['1.12.2', 'BungeeCord 1.8.x-1.21.x', 'yes'], ['1.21.9', 'BungeeCord 1.8.x-1.21.x', 'yes'], ['1.7.10', 'BungeeCord 1.8.x-1.21.x', 'no'], ['1.21.4', '§bTankMC §71.8 – 1.21.4', 'yes'], ['1.21.4', 'Paper 1.21.4', 'yes'], ['1.21.3', 'Paper 1.21.4', 'unknown'], ['1.20.1', 'Paper 1.21.4', 'unknown'],
  ['1.21.4', 'Velocity 3.3.0-SNAPSHOT', 'unknown'], ['1.21.4', '', 'unknown'], ['1.21.4', 'Özel Sunucu', 'unknown'], ['24w14a', 'Paper 1.21.4', 'unknown'], ['1.21.4', '1.21.4-1.8', 'unknown']] as const) assert.equal(C(t, s), e, `${t} / ${s}`)
assert.equal(compatWith('1.21.4', parseServerVersion(undefined)), 'unknown')
ok('proxy sürüm aralıkları (Velocity/Bungee/özel adlı, x joker, § renk kodu, tire türleri): aralık içi=uyumlu, dışı=uyumsuz, tek sürüm/belirsiz/proxy sürümü/snapshot=doğrulanamadı')
// ---- sürüm yönetimi
const root = tmp(), vd = path.join(root, 'versions'); const mkv = (id: string, files: Record<string, string> = { [id + '.jar']: 'x'.repeat(1000), [id + '.json']: '{}' }) => { fs.mkdirSync(path.join(vd, id, 'natives'), { recursive: true }); for (const [f, c] of Object.entries(files)) fs.writeFileSync(path.join(vd, id, f), c) }
for (const id of ['1.21.4', 'fabric-loader-0.16.9-1.21.4', '1.20.1', '1.20.1-forge-47.2.0', '1.19.4', 'neoforge-21.1.77', '24w14a', 'fabric-loader-0.16.9-24w14a']) mkv(id)
fs.mkdirSync(path.join(root, 'libraries', 'a'), { recursive: true }); fs.writeFileSync(path.join(root, 'libraries', 'a', 'lib.jar', ), 'lib'); fs.mkdirSync(path.join(root, 'assets')); fs.mkdirSync(path.join(root, 'saves', 'W'), { recursive: true }); fs.writeFileSync(path.join(root, 'saves', 'W', 'level.dat'), 'dünya')
const I = (id: string, name: string, mc: string, loader: string) => ({ id, name, mc, loader, mods: [] }) as any
const insts = [I('a', 'PvP', '1.21.4', 'fabric'), I('b', 'Eski', '1.20.1', 'forge')]
assert.deepEqual(['1.21.4', 'fabric-loader-0.16.9-1.21.4', '1.20.1-forge-47.2.0', 'neoforge-21.1.77', 'fabric-loader-0.16.9-24w14a', '24w14a'].map(i => { const e = vm.parseEntry(i); return `${e.kind}:${e.mc}:${e.loader ?? '-'}` }), ['vanilla:1.21.4:-', 'loader:1.21.4:fabric', 'loader:1.20.1:forge', 'loader:1.21.1:neoforge', 'loader:24w14a:fabric', 'vanilla:24w14a:-'])
assert.deepEqual(vm.usedBy(insts, vm.parseEntry('1.21.4')), ['PvP']); assert.deepEqual(vm.usedBy(insts, vm.parseEntry('fabric-loader-0.16.9-1.21.4')), ['PvP']); assert.deepEqual(vm.usedBy(insts, vm.parseEntry('1.19.4')), [])
const p1 = await vm.plan(vd, '1.21.4', insts); assert.deepEqual(p1.blockedBy, ['PvP']); assert.deepEqual(p1.dirs.sort(), ['1.21.4', 'fabric-loader-0.16.9-1.21.4']); assert(p1.size >= 2000)
await rejects(vm.remove(vd, '1.21.4', insts, false), /PvP/); await rejects(vm.remove(vd, '1.20.1', insts, false), /Eski/); assert(fs.existsSync(path.join(vd, '1.21.4', '1.21.4.jar')))
await rejects(vm.remove(vd, '1.19.4', insts, true), /çalışırken/); for (const bad of ['../libraries', '..', 'a/b', '', '1.19.4/..', 'yok']) await rejects(vm.remove(vd, bad, insts, false), /Geçersiz|kurulu değil/)
const r1 = await vm.remove(vd, '1.19.4', insts, false); assert.equal(r1.freed >= 1000, true); assert(!fs.existsSync(path.join(vd, '1.19.4')))
const r2 = await vm.remove(vd, '24w14a', insts, false); assert.deepEqual(r2.removed.sort(), ['24w14a', 'fabric-loader-0.16.9-24w14a']); assert(!fs.existsSync(path.join(vd, 'fabric-loader-0.16.9-24w14a')))
assert(fs.existsSync(path.join(root, 'libraries', 'a', 'lib.jar')) && fs.existsSync(path.join(root, 'assets')) && fs.readFileSync(path.join(root, 'saves', 'W', 'level.dat'), 'utf8') === 'dünya' && fs.existsSync(path.join(vd, '1.21.4')) && fs.existsSync(path.join(vd, '1.20.1')))
ok('sürüm kaldırma: kullanan profil varsa engellenir (profil adlarıyla); kullanılmayan sürüm (ve ona dayanan yükleyici klasörü) silinir; çalışırken, geçersiz/yol kaçışlı adlarda reddedilir; kitaplıklar, assets, dünyalar ve diğer sürümler korunur')
if (process.platform !== 'win32') { fs.symlinkSync(root, path.join(vd, 'baglanti')); await rejects(vm.remove(vd, 'baglanti', insts, false), /Sembolik|kurulu değil/); assert(fs.existsSync(path.join(root, 'saves'))); ok('sembolik bağlantı üzerinden silme engellenir') }
// ---- Java ön kontrolü
const val = (major: number) => async (p: string) => p.endsWith('java.exe') ? { ok: true as const, info: { major } } : { ok: false as const, error: 'Seçilen dosya java.exe değil' }
assert.deepEqual(await javaCheck({ auto: true, javaPath: '', need: 21, mc: '1.21.4' }, val(8)), { ok: true })
assert.equal((await javaCheck({ auto: false, javaPath: '', need: 21, mc: '1.21.4' }, val(21)) as any).code, 'no-java'); assert.equal((await javaCheck({ auto: false, javaPath: 'C:\\x\\a.sh', need: 21, mc: '1.21.4' }, val(21)) as any).code, 'bad-java')
const old = await javaCheck({ auto: false, javaPath: 'C:\\j\\java.exe', need: 21, mc: '1.21.4', fromProfile: true }, val(17)) as any; assert.equal(old.code, 'old-java'); assert.match(old.message, /Java 17.*Java 21/); assert.match(old.message, /Profildeki/)
assert.deepEqual(await javaCheck({ auto: false, javaPath: 'C:\\j\\java.exe', need: 21, mc: '1.21.4' }, val(21)), { ok: true, warn: undefined }); assert.match(((await javaCheck({ auto: false, javaPath: 'C:\\j\\java.exe', need: 17, mc: '1.20.1' }, val(21))) as any).warn, /yeni/); assert.equal((await javaCheck({ auto: false, javaPath: 'C:\\j\\java.exe', need: null, mc: 'x' }, val(8))).ok, true)
ok('Java ön kontrolü: otomatik açıksa geçer; kapalı + Java yok/geçersiz/yetersiz ise başlatma reddedilir (anlaşılır yönlendirme); profil Java’sı ayrı belirtilir; daha yeni Java uyarı verir')
// ---- açılış ölçümü
const pd = tmp(), OS = 1_000_000
assert.deepEqual([perf.classify(null, OS), perf.classify(500, OS), perf.classify(2_000_000, OS), perf.classify(2_000_000, null)], ['first', 'after-reboot', 'normal', 'unknown'])
const st = (t: number) => ({ ready: 300, windowCreated: 320, readyToShow: 600, loaded: 700, firstFrame: 650, interactive: t })
perf.addBoot(pd, '0.1.9', OS, st(1800), 1_500_000); perf.addBoot(pd, '0.1.9', OS, st(900), 1_600_000); perf.addBoot(pd, '0.1.9', OS, st(1100), 1_700_000); perf.addBoot(pd, '0.1.9', 1_800_000, st(2500), 1_900_000); perf.addBoot(pd, '0.1.9', 1_800_000, st(1000), 1_950_000)
const sm = perf.summarize(perf.loadBoots(pd)); assert.equal(sm.first!.total, 1800); assert.equal(sm.lastNormal!.total, 1000); assert.equal(sm.lastAfterReboot!.total, 2500); assert.deepEqual(sm.normal, { n: 3, min: 900, avg: 1000, max: 1100 }); assert.deepEqual(sm.afterReboot, { n: 1, min: 2500, avg: 2500, max: 2500 }); assert.equal(sm.last!.stages.firstFrame, 650)
fs.writeFileSync(path.join(pd, 'boot-times.json'), JSON.stringify([{ at: 5, ready: 300, interactive: 900, cold: true }])); assert.deepEqual(perf.loadBoots(pd), [{ at: 5, ver: '', type: 'unknown', stages: { ready: 300, interactive: 900 }, total: 900 }])
fs.writeFileSync(path.join(pd, 'boot-times.json'), '{bozuk'); assert.deepEqual(perf.loadBoots(pd), [])
ok('açılış tanılaması: ilk kayıt / yeniden başlatma sonrası / normal ayrımı (güvenilmezse “unknown”), aşama süreleri, son/ilk/son normal/ortalama; eski biçim ve bozuk dosya güvenli')
// ---- bağımlılık güvenliği (kaldırma/devre dışı bırakma)
const db: Record<string, any> = {}, bytes: Record<string, Buffer> = {}
const api = { async getJson(p: string, q?: any) { const k = q ? p + '?' + Object.keys(q).sort().map(x => `${x}=${q[x]}`).join('&') : p; if (!(k in db)) throw new Error('404 ' + k); return db[k] }, async getBytes(u: string) { return bytes[u] } }
const U = (x: string) => 'https://cdn.modrinth.com/' + x, vk = (pid: string) => `/project/${pid}/version?game_versions=["1.21.4"]&loaders=["fabric"]`
const mod = (pid: string, deps: [string, string][] = [], mc = ['1.21.4']) => { const b = Buffer.from(pid); bytes[U(pid + '.jar')] = b; db['/project/' + pid] = { title: 'Mod ' + pid }; const v = { id: pid + 'V', project_id: pid, version_number: '1', version_type: 'release', game_versions: mc, loaders: ['fabric'], files: [{ primary: true, filename: pid + '.jar', url: U(pid + '.jar'), hashes: { sha512: createHash('sha512').update(b).digest('hex') }, size: b.length }], dependencies: deps.map(([p, t]) => ({ project_id: p, dependency_type: t })) }; db['/version/' + v.id] = v; db[vk(pid)] = [v]; return v }
mod('LIBCCCCC'); mod('MODAAAAA', [['LIBCCCCC', 'required']]); mod('MODBBBBB', [['LIBCCCCC', 'required']]); mod('OPTOOOOO'); mod('MODDDDDD', [['OLDLIBBB', 'required']])
mod('OLDLIBBB', [], ['1.20.1']); db[vk('OLDLIBBB')] = [] // bağımlılık sürümü başka Minecraft sürümüne ait
db['/version/OLDLIBBBV'].game_versions = ['1.20.1']
const c = { root: tmp(), api }, ins = (await mi.createInstance(c, 'T', '1.21.4', 'fabric')).instance
await mi.installMod(c, ins.id, 'MODAAAAA'); await mi.installMod(c, ins.id, 'MODBBBBB')
let cur = mi.loadAll(c)[0]; assert.deepEqual(cur.mods.map(m => m.projectId).sort(), ['LIBCCCCC', 'MODAAAAA', 'MODBBBBB']); assert.equal(cur.mods.filter(m => m.projectId === 'LIBCCCCC').length, 1, 'ortak bağımlılık tek kez kurulur'); assert.deepEqual(cur.mods.find(m => m.projectId === 'MODAAAAA')!.needs, ['LIBCCCCC'])
assert.deepEqual(mi.dependentsOf(cur, 'LIBCCCCC').sort(), ['Mod MODAAAAA', 'Mod MODBBBBB'])
await rejects(mi.removeMod(c, ins.id, 'LIBCCCCC'), /MODAAAAA/); await rejects(mi.toggleMod(c, ins.id, 'LIBCCCCC'), /MODBBBBB/); assert(fs.existsSync(path.join(c.root, 'instances', ins.id, 'mods', 'LIBCCCCC.jar')))
await mi.removeMod(c, ins.id, 'MODAAAAA'); await rejects(mi.removeMod(c, ins.id, 'LIBCCCCC'), /MODBBBBB/) // B hâlâ gerektiriyor
await mi.toggleMod(c, ins.id, 'MODBBBBB'); const dis = await mi.toggleMod(c, ins.id, 'LIBCCCCC'); assert.equal(dis.instance.mods.find(m => m.projectId === 'LIBCCCCC')!.enabled, false, 'gerektiren mod devre dışıysa bağımlılık devre dışı bırakılabilir')
await mi.toggleMod(c, ins.id, 'LIBCCCCC'); await mi.toggleMod(c, ins.id, 'MODBBBBB'); await mi.removeMod(c, ins.id, 'LIBCCCCC', true); assert(!mi.loadAll(c)[0].mods.some(m => m.projectId === 'LIBCCCCC'))
ok('bağımlılık güvenliği: ortak bağımlılık tek kez kurulur; başka modların gerektirdiği mod kaldırılamaz/devre dışı bırakılamaz (onayla "force" ile mümkün); gerektiren mod devre dışıysa serbest')
const before = fs.readdirSync(path.join(c.root, 'instances', ins.id, 'mods')).sort()
await rejects(mi.installMod(c, ins.id, 'MODDDDDD'), /bağımlılık|uyumlu/i); assert.deepEqual(fs.readdirSync(path.join(c.root, 'instances', ins.id, 'mods')).sort(), before)
db['/project/MODEEEEE'] = { title: 'E' }; { const b = Buffer.from('E'); bytes[U('E.jar')] = b; const v = { id: 'EV', project_id: 'MODEEEEE', version_number: '1', version_type: 'release', game_versions: ['1.21.4'], loaders: ['fabric'], files: [{ primary: true, filename: 'E.jar', url: U('E.jar'), hashes: { sha512: createHash('sha512').update(b).digest('hex') } }], dependencies: [{ project_id: 'LIBCCCCC', dependency_type: 'required', version_id: 'OLDLIBBBV' }, { project_id: 'OPTOOOOO', dependency_type: 'optional' }] }; db['/version/EV'] = v; db[vk('MODEEEEE')] = [v] }
db['/version/OLDLIBBBV'].project_id = 'LIBCCCCC'; await mi.installMod(c, ins.id, 'MODEEEEE'); cur = mi.loadAll(c)[0]; const lib = cur.mods.find(m => m.projectId === 'LIBCCCCC')!; assert.notEqual(lib.versionId, 'OLDLIBBBV', 'bağımlılığın belirttiği sürüm uyumsuzsa uyumlu sürüm seçilir'); assert(!cur.mods.some(m => m.projectId === 'OPTOOOOO'))
ok('bağımlılığın belirttiği sürüm farklı Minecraft sürümüne aitse kurulmaz (uyumlu sürüm aranır); uyumlu bağımlılık sürümü yoksa tüm kurulum geri alınır; isteğe bağlı bağımlılık kurulmaz')
