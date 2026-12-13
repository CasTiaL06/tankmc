import assert from 'assert'; import crypto from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as mi from '@E/modinstall.ts'
import * as ct from '@E/content.ts'
import { facets, categories, projectDetail } from '@E/modrinth.ts'
import { PROVIDERS, providerFor } from '@E/provider.ts'
import { ZipWriter } from '@E/zipwrite.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const sha = (b: Buffer, a = 'sha512') => crypto.createHash(a).update(b).digest('hex'), B = (s: string) => Buffer.from(s)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-')); let zc = 0
const zipBuf = (files: Record<string, Buffer>) => { const f = path.join(tmp, `z${zc++}.zip`), z = new ZipWriter(f); for (const [k, v] of Object.entries(files)) z.add(k, v); z.finish(); return fs.readFileSync(f) }
assert.equal(facets({ type: 'shader', mc: '1.21.4', loader: 'fabric', category: 'realistic' }), '[["project_type:shader"],["versions:1.21.4"],["categories:realistic"]]')
assert.equal(facets({ type: 'datapack', mc: '1.21.4', loader: 'fabric' }), '[["project_type:mod"],["categories:datapack"],["versions:1.21.4"]]')
assert.equal(facets({ type: 'resourcepack', category: '16x' }), '[["project_type:resourcepack"],["categories:16x"]]'); assert.equal(facets({ type: 'mod', loader: 'neoforge' }), '[["project_type:mod"],["categories:neoforge"]]'); assert.equal(facets({ type: 'modpack', loader: 'quilt', category: 'A B' }), '[["project_type:modpack"],["categories:quilt"]]')
assert.deepEqual(await categories('shader', async () => [{ name: 'realistic', project_type: 'shader' }, { name: 'cursed', project_type: 'mod' }, { name: '../x', project_type: 'shader' }, { name: 'cartoon', project_type: 'shader' }]), ['realistic', 'cartoon']); assert.deepEqual(await categories('datapack', async () => { throw new Error('çağrılmamalı') }), [])
const IM = { modrinth: {} as any }; assert.equal(providerFor(undefined, IM), providerFor('modrinth', IM))
assert.throws(() => providerFor('curseforge', IM), /API anahtarı/); assert.throws(() => providerFor('bilinmeyen', {}), /Bilinmeyen/); assert.deepEqual(PROVIDERS.map(p => [p.id, p.available]), [['modrinth', true], ['curseforge', false]])
ok('içerik türlerine göre arama süzgeçleri (mod/paket/shader/kaynak paketi/veri paketi), kategoriler; CurseForge anahtarsız kullanılamaz olarak işaretli, sahte entegrasyon yok')
const PD = { id: 'XXXXXXXX', slug: 'x', project_type: 'mod', title: 'X', description: 'kısa', body: 'gövde', gallery: [{ url: 'https://cdn.modrinth.com/g1.png', title: 'bir' }, { url: 'https://evil.com/g.png' }], source_url: 'https://github.com/a/b', license: { name: 'MIT' }, downloads: 9, followers: 3, client_side: 'required', server_side: 'optional', loaders: ['fabric', '../x'], categories: ['optimization'], game_versions: ['1.21.4', '1.21.3'] }
const det = await projectDetail('XXXXXXXX', async (p: string) => p === '/project/XXXXXXXX' ? PD : p === '/project/XXXXXXXX/version' ? [{ id: 'v2', version_number: '2.0', name: 'İki', version_type: 'beta', date_published: '2026-01-02T03:04:05Z', downloads: 5, changelog: 'x'.repeat(5000), game_versions: ['1.21.4'], loaders: ['fabric', 'quilt', 'x y'], files: [{ filename: 'a.mrpack' }], dependencies: [{ project_id: 'DEPDEPDE', dependency_type: 'required' }, { dependency_type: 'required' }, { project_id: '../x' }] }] : [{ id: 'DEPDEPDE', title: 'Fabric API' }])
const dp = det.project; assert.equal(dp.gallery.length, 1); assert.deepEqual(dp.links, [{ label: 'Kaynak kodu', url: 'https://github.com/a/b' }]); assert.deepEqual(dp.loaders, ['fabric']); assert.equal(dp.license, 'MIT')
const dv = dp.versions[0]; assert.equal(dv.changelog.length, 2000); assert.deepEqual(dv.loaders, ['fabric', 'quilt']); assert.equal(dv.hasPack, true); assert.deepEqual(dv.deps, [{ projectId: 'DEPDEPDE', type: 'required' }]); assert.equal(dp.depNames.DEPDEPDE, 'Fabric API'); assert.equal(dv.date, '2026-01-02')
await rejects(projectDetail('../x', async () => ({})), /Geçersiz/)
ok('proje ayrıntısı: açıklama, yalnızca Modrinth görselleri, lisans, tüm sürümler (değişiklik notu, yükleyiciler, bağımlılık adları); yalnızca kaynak kodu bağlantısı')
const db: Record<string, any> = {}, bytes: Record<string, Buffer> = {}, posts: Record<string, (b: any) => any> = {}
const api = { async getJson(p: string, q?: any) { const k = q ? p + '?' + Object.keys(q).sort().map(x => `${x}=${q[x]}`).join('&') : p; if (!(k in db)) throw new Error('404 ' + k); return db[k] }, async getBytes(u: string) { if (!(u in bytes)) throw new Error('404 ' + u); return bytes[u] }, async postJson(p: string, b: any) { return posts[p](b) } }
const file = (name: string, buf: Buffer, url: string) => ({ primary: true, filename: name, url, hashes: { sha512: sha(buf), sha1: sha(buf, 'sha1') }, size: buf.length })
const U = (x: string) => 'https://cdn.modrinth.com/' + x
const ver = (id: string, pid: string, f: any, extra: any = {}) => ({ id, project_id: pid, version_number: id, version_type: 'release', game_versions: ['1.21.4'], loaders: ['fabric'], files: [f], dependencies: [], ...extra })
const vk = (pid: string, loader?: string) => `/project/${pid}/version?game_versions=["1.21.4"]${loader ? `&loaders=["${loader}"]` : ''}`
const RP1 = B('rp1'), RP2 = B('rp2'), SH = B('sh'), DP = B('dp')
db['/project/RRRRRRRR'] = { title: 'Güzel Doku', icon_url: U('rp.png') }; db['/project/SSSSSSSS'] = { title: 'Gölge' }; db['/project/DDDDDDDD'] = { title: 'Veri' }
bytes[U('rp1.zip')] = RP1; bytes[U('rp2.zip')] = RP2; bytes[U('sh.zip')] = SH; bytes[U('dp.zip')] = DP
db[vk('RRRRRRRR')] = [ver('rp1', 'RRRRRRRR', file('doku-1.zip', RP1, U('rp1.zip')))]; db[vk('SSSSSSSS')] = [ver('sh1', 'SSSSSSSS', file('golge.zip', SH, U('sh.zip')))]; db[vk('DDDDDDDD')] = [ver('dp1', 'DDDDDDDD', file('veri.zip', DP, U('dp.zip')))]
db['/version/rp1'] = db[vk('RRRRRRRR')][0]; db['/version/old'] = ver('old', 'RRRRRRRR', file('doku-1.zip', RP1, U('rp1.zip')), { game_versions: ['1.20.1'] }); db['/version/other'] = ver('other', 'ZZZZZZZZ', file('x.zip', RP1, U('rp1.zip')))
db['/version/jar'] = ver('jar', 'RRRRRRRR', file('mod.jar', RP1, U('rp1.zip'))); db['/version/bad'] = ver('bad', 'RRRRRRRR', { ...file('kotu.zip', RP1, U('rp1.zip')), hashes: { sha512: 'yanlis' } })
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ct-r-')), c = { root, api }, D = (id: string) => path.join(root, 'instances', id)
const fab = (await mi.createInstance(c, 'Fabric', '1.21.4', 'fabric')).instance, van = (await mi.createInstance(c, 'Vanilla', '1.21.4', 'vanilla')).instance
const r1 = await ct.installContent(c, fab.id, 'resourcepack', 'RRRRRRRR'); assert.equal(fs.readFileSync(path.join(D(fab.id), 'resourcepacks/doku-1.zip'), 'utf8'), 'rp1'); assert.deepEqual(r1.instance.content![0].kind, 'resourcepack'); assert.match(r1.warnings[0], /Kaynak Paketleri/)
await rejects(ct.installContent(c, fab.id, 'resourcepack', 'RRRRRRRR'), /zaten kurulu/)
const fab2 = (await mi.createInstance(c, 'Fabric2', '1.21.4', 'fabric')).instance
await rejects(ct.installContent(c, fab2.id, 'resourcepack', 'RRRRRRRR', 'old'), /uyumlu değil/); await rejects(ct.installContent(c, fab2.id, 'resourcepack', 'RRRRRRRR', 'other'), /uyumlu değil/); await rejects(ct.installContent(c, fab2.id, 'resourcepack', 'RRRRRRRR', 'jar'), /Desteklenmeyen dosya/); await rejects(ct.installContent(c, fab2.id, 'resourcepack', 'RRRRRRRR', 'bad'), /doğrulanamadı/); await rejects(ct.installContent(c, fab2.id, 'harita' as any, 'RRRRRRRR'), /Geçersiz içerik/); await rejects(ct.installContent(c, fab2.id, 'resourcepack', '../x'), /Geçersiz/)
assert.equal(fs.existsSync(path.join(D(fab2.id), 'resourcepacks')) && fs.readdirSync(path.join(D(fab2.id), 'resourcepacks')).length, false); assert.equal(mi.loadAll(c).find(x => x.id === fab2.id)!.content, undefined)
ok('kaynak paketi kurulumu: doğru klasöre, kayıtla; yinelenen, uyumsuz sürüm, başka projenin sürümü, .jar dosyası, bozuk özet, geçersiz tür/kimlik reddedilir ve hiçbir dosya yazılmaz')
const s1 = await ct.installContent(c, van.id, 'shader', 'SSSSSSSS'); assert.match(s1.warnings[0], /OptiFine/); assert(fs.existsSync(path.join(D(van.id), 'shaderpacks/golge.zip')))
const s2 = await ct.installContent(c, fab.id, 'shader', 'SSSSSSSS'); assert.match(s2.warnings[0], /Iris/)
const L = mi.loadAll(c); L.find(x => x.id === fab2.id)!.mods.push({ projectId: 'IRISIRIS', versionId: 'v', title: 'Iris Shaders', version: '1', file: 'iris.jar', icon: null, enabled: true, dep: false }); mi.commit(c, L)
const s3 = await ct.installContent(c, fab2.id, 'shader', 'SSSSSSSS'); assert.deepEqual(s3.warnings, [])
ok('shader uyumluluğu: Vanilla’da OptiFine uyarısı, Iris yoksa uyarı, Iris kuruluysa uyarı yok')
fs.mkdirSync(path.join(D(fab.id), 'saves/Dunya 1'), { recursive: true }); fs.mkdirSync(path.join(D(fab.id), 'saves/Dunya2'), { recursive: true }); fs.writeFileSync(path.join(D(fab.id), 'saves/dosya.txt'), 'x')
assert.deepEqual(ct.listWorlds(c, fab.id), ['Dunya 1', 'Dunya2']); assert.deepEqual(ct.listWorlds(c, van.id), [])
await rejects(ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD'), /dünya/); await rejects(ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, 'Yok'), /dünya/); await rejects(ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, '../x'), /dünya/); await rejects(ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, 'a\\b'), /dünya/)
const d1 = await ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, 'Dunya 1'); assert.equal(fs.readFileSync(path.join(D(fab.id), 'saves/Dunya 1/datapacks/veri.zip'), 'utf8'), 'dp'); assert.equal(d1.instance.content!.find(x => x.kind === 'datapack')!.world, 'Dunya 1')
await ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, 'Dunya2'); await rejects(ct.installContent(c, fab.id, 'datapack', 'DDDDDDDD', undefined, 'Dunya2'), /zaten kurulu/)
ok('veri paketi: dünya listesi, geçerli dünya zorunlu (yok/geçersiz/yol karakteri reddedilir), seçilen dünyanın datapacks klasörüne kurulur; aynı paket farklı dünyalara kurulabilir')
db[vk('RRRRRRRR')] = [ver('rp2', 'RRRRRRRR', file('doku-2.zip', RP2, U('rp2.zip'))), ...db[vk('RRRRRRRR')]]
const up = await ct.checkContentUpdates(c, fab.id); assert.deepEqual(up.updates.map(x => [x.kind, x.projectId, x.from, x.to]), [['resourcepack', 'RRRRRRRR', 'rp1', 'rp2']]); assert.equal(up.failed, 0)
const u2 = await ct.updateContent(c, fab.id, 'resourcepack', 'RRRRRRRR'); assert(fs.existsSync(path.join(D(fab.id), 'resourcepacks/doku-2.zip')) && !fs.existsSync(path.join(D(fab.id), 'resourcepacks/doku-1.zip'))); assert.equal(u2.instance.content!.find(x => x.kind === 'resourcepack')!.version, 'rp2')
await ct.removeContent(c, fab.id, 'datapack', 'DDDDDDDD', 'Dunya2'); assert(!fs.existsSync(path.join(D(fab.id), 'saves/Dunya2/datapacks/veri.zip'))); assert(fs.existsSync(path.join(D(fab.id), 'saves/Dunya 1/datapacks/veri.zip')))
await ct.removeContent(c, fab.id, 'resourcepack', 'RRRRRRRR'); await rejects(ct.removeContent(c, fab.id, 'resourcepack', 'RRRRRRRR'), /kurulu değil/)
ok('içerik güncelleme denetimi/güncelleme (eski dosya silinir) ve kaldırma (yalnızca seçilen dünyadaki paket)')
const MJ = B('mod-m'), CJ = B('mod-c')
db['/project/MMMMMMMM'] = { title: 'Mod M' }; db['/project/CCCCCCCC'] = { title: 'Mod C' }; bytes[U('m.jar')] = MJ; bytes[U('c.jar')] = CJ
db[vk('CCCCCCCC', 'fabric')] = [ver('c1', 'CCCCCCCC', file('c.jar', CJ, U('c.jar')))]; db[vk('MMMMMMMM', 'fabric')] = [ver('m1', 'MMMMMMMM', file('m.jar', MJ, U('m.jar')), { dependencies: [{ project_id: 'CCCCCCCC', dependency_type: 'incompatible' }] })]
await mi.installMod(c, fab.id, 'CCCCCCCC'); await rejects(mi.installMod(c, fab.id, 'MMMMMMMM'), /“Mod M” ile kurulu “Mod C” modu birbiriyle çakışıyor/)
assert(!fs.existsSync(path.join(D(fab.id), 'mods/m.jar'))); assert.equal(mi.loadAll(c).find(x => x.id === fab.id)!.mods.length, 1)
const okp = (await mi.createInstance(c, 'Temiz', '1.21.4', 'fabric')).instance; await mi.installMod(c, okp.id, 'MMMMMMMM'); assert(fs.existsSync(path.join(D(okp.id), 'mods/m.jar')))
ok('mod çakışması: sürüm “uyumsuz” olarak işaretlediği bir mod kuruluysa kurulum nedenini söyleyerek reddedilir (indirmeden önce); çakışan yoksa kurulur')
const A1 = B('a1'), A2 = B('a2'), BB = B('b'), RPK = B('rpk'), idx = (mc: string, files: any[]) => B(JSON.stringify({ formatVersion: 1, game: 'minecraft', name: 'Paket', dependencies: { minecraft: mc, 'fabric-loader': '0.16.0' }, files }))
const pf = (p: string, b: Buffer, u: string) => ({ path: p, hashes: { sha1: sha(b, 'sha1'), sha512: sha(b) }, downloads: [U(u)], fileSize: b.length }); for (const [u, b] of [['a1.jar', A1], ['a2.jar', A2], ['b.jar', BB], ['rpk.zip', RPK]] as [string, Buffer][]) bytes[U(u)] = b
const mp = (u: string, mc: string, files: any[], over: Record<string, Buffer>, tamper = false) => { const z = zipBuf({ 'modrinth.index.json': idx(mc, files), ...over }); bytes[U(u)] = z; return { primary: true, filename: 'p.mrpack', url: U(u), hashes: { sha512: tamper ? 'yanlis' : sha(z) } } }
const pv = (id: string, f: any) => ({ id, version_number: id, version_type: 'release', game_versions: ['1.21.4'], loaders: ['fabric'], files: [f] })
const V1 = pv('pv1', mp('pv1.mrpack', '1.21.4', [pf('mods/a1.jar', A1, 'a1.jar'), pf('mods/b.jar', BB, 'b.jar'), pf('resourcepacks/rp.zip', RPK, 'rpk.zip')], { 'overrides/config/x.txt': B('v1') }))
const V2 = pv('pv2', mp('pv2.mrpack', '1.21.4', [pf('mods/a2.jar', A2, 'a2.jar'), pf('mods/b.jar', BB, 'b.jar')], { 'overrides/config/x.txt': B('v2'), 'overrides/config/new.txt': B('yeni') }))
const V3 = pv('pv3', mp('pv3.mrpack', '1.20.1', [pf('mods/a2.jar', A2, 'a2.jar')], {})), V4 = pv('pv4', mp('pv4.mrpack', '1.21.4', [pf('mods/a2.jar', A2, 'a2.jar')], {}, true))
db['/project/PPPPPPPP'] = { title: 'Paket', icon_url: U('pk.png') }; db['/project/PPPPPPPP/version'] = [V1]; db[vk('PPPPPPPP', 'fabric')] = [V1]
posts['/version_files'] = b => { assert.equal(b.algorithm, 'sha1'); return { [sha(A1, 'sha1')]: { id: 'vA1', project_id: 'MODAAAAA', version_number: '1.0' }, [sha(A2, 'sha1')]: { id: 'vA2', project_id: 'MODAAAAA', version_number: '2.0' } } }
db['/projects?ids=["MODAAAAA"]'] = [{ id: 'MODAAAAA', title: 'Sodium', icon_url: U('sod.png') }]
const pk = (await mi.installModpack(c, 'PPPPPPPP')).instance, byFile = (i: any, f: string) => i.mods.find((m: any) => m.file === f)
assert.equal(byFile(pk, 'a1.jar').projectId, 'MODAAAAA'); assert.equal(byFile(pk, 'a1.jar').title, 'Sodium'); assert.equal(byFile(pk, 'a1.jar').version, '1.0'); assert(byFile(pk, 'a1.jar').pack); assert(byFile(pk, 'b.jar').projectId.startsWith('file-')); assert.deepEqual(pk.packFiles, ['mods/a1.jar', 'mods/b.jar', 'resourcepacks/rp.zip'])
ok('mod paketi kurulumu sonrası paket modları dosya özetiyle Modrinth’te tanınır (a1.jar → “Sodium”, güncelleme denetimine açılır); tanınmayanlar dosya adıyla kalır; paket dosya listesi saklanır')
db['/project/PPPPPPPP/version'] = [V2, V1, V3, V4]; db[vk('PPPPPPPP', 'fabric')] = [V2, V1, V3, V4]
const chk = await mi.packCheck(c, pk.id); assert.equal(chk.current.id, 'pv1'); assert.equal(chk.latest!.id, 'pv2'); assert.equal(chk.versions.length, 4)
const P = D(pk.id); fs.writeFileSync(path.join(P, 'config/x.txt'), 'KULLANICI'); fs.mkdirSync(path.join(P, 'saves/W'), { recursive: true }); fs.writeFileSync(path.join(P, 'saves/W/level.dat'), 'dünya'); fs.writeFileSync(path.join(P, 'mods/kullanici.jar'), 'u')
const L2 = mi.loadAll(c); L2.find(x => x.id === pk.id)!.mods.push({ projectId: 'USERUSER', versionId: 'v', title: 'Benim Modum', version: '1', file: 'kullanici.jar', icon: null, enabled: true, dep: false }); mi.commit(c, L2)
await rejects(mi.updatePack(c, pk.id, 'pv4'), /doğrulanamadı/); await rejects(mi.updatePack(c, pk.id, 'pv3'), /farklı bir Minecraft/); await rejects(mi.updatePack(c, pk.id, 'yok'), /bulunamadı/)
assert(fs.existsSync(path.join(P, 'mods/a1.jar'))); assert(!fs.existsSync(path.join(P, 'mods/a2.jar'))); assert.equal(mi.loadAll(c).find(x => x.id === pk.id)!.pack!.versionId, 'pv1'); assert(!fs.existsSync(path.join(P, '.tc-update')))
const upd = await mi.updatePack(c, pk.id); assert.equal(upd.updated, true); const ui = upd.instance
assert(!fs.existsSync(path.join(P, 'mods/a1.jar')) && fs.existsSync(path.join(P, 'mods/a2.jar')) && fs.existsSync(path.join(P, 'mods/b.jar')) && fs.existsSync(path.join(P, 'mods/kullanici.jar'))); assert(!fs.existsSync(path.join(P, 'resourcepacks/rp.zip')))
assert.equal(fs.readFileSync(path.join(P, 'config/x.txt'), 'utf8'), 'KULLANICI'); assert.equal(fs.readFileSync(path.join(P, 'config/new.txt'), 'utf8'), 'yeni'); assert.equal(fs.readFileSync(path.join(P, 'saves/W/level.dat'), 'utf8'), 'dünya'); assert(!fs.existsSync(path.join(P, '.tc-update')))
assert.equal(ui.pack!.versionId, 'pv2'); assert.deepEqual(ui.packFiles, ['mods/a2.jar', 'mods/b.jar']); assert.equal(byFile(ui, 'a2.jar').title, 'Sodium'); assert.equal(byFile(ui, 'a2.jar').version, '2.0'); assert(ui.mods.some((m: any) => m.file === 'kullanici.jar' && !m.pack)); assert(!ui.mods.some((m: any) => m.file === 'a1.jar'))
assert.equal((await mi.updatePack(c, pk.id)).updated, false)
ok('paket güncelleme: eski paket dosyaları kaldırılır, yeniler eklenir; kullanıcının modu, dünyalar ve düzenlenmiş ayar dosyası korunur, yeni ayar dosyaları eklenir; bozuk özet/farklı Minecraft/bilinmeyen sürümde hiçbir şey değişmez; güncelse işlem yok')
