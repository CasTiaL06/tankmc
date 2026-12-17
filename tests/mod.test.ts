import crypto from 'crypto'; import zlib from 'zlib'; import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'
import { readZip } from '@E/zip.ts'
import { isAllowedUrl, facets, pickVersion, verifyHash, search, project } from '@E/modrinth.ts'
import * as mi from '@E/modinstall.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const sha = (b: Buffer, a = 'sha512') => crypto.createHash(a).update(b).digest('hex')
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }

// --- test için küçük zip yazıcı (stored + deflate)
function zip(files: Record<string, Buffer>, deflate = true): Buffer {
  const parts: Buffer[] = [], cd: Buffer[] = []; let off = 0
  for (const [name, data] of Object.entries(files)) {
    const nb = Buffer.from(name), comp = deflate && !name.endsWith('/') ? zlib.deflateRawSync(data) : data, m = comp === data ? 0 : 8, crc = zlib.crc32(data)
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(m, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nb.length, 26)
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(m, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42)
    parts.push(lh, nb, comp); cd.push(ch, nb); off += 30 + nb.length + comp.length
  }
  const cdb = Buffer.concat(cd), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(cd.length / 2, 8); e.writeUInt16LE(cd.length / 2, 10); e.writeUInt32LE(cdb.length, 12); e.writeUInt32LE(off, 16)
  return Buffer.concat([...parts, cdb, e])
}
// --- zip
const z = readZip(zip({ 'a.txt': Buffer.from('merhaba'), 'dir/': Buffer.alloc(0), 'dir/b.bin': Buffer.alloc(5000, 7) }))
assert.equal(z.length, 3); assert.equal(z[0].read().toString(), 'merhaba'); assert(z[1].dir); assert.equal(z[2].read().length, 5000)
assert.equal(readZip(zip({ 'x': Buffer.from('s') }, false))[0].read().toString(), 's')
assert.throws(() => readZip(Buffer.from('bu zip degil bu zip degil bu zip degil'))); assert.throws(() => readZip(zip({ a: Buffer.from('xyz') }).subarray(0, 40)))
ok('zip okuyucu: deflate + stored + klasör girdisi, bozuk/kesik dosya reddi')
// --- yardımcılar
assert(isAllowedUrl('https://cdn.modrinth.com/data/x.jar') && isAllowedUrl('https://github.com/a/b'))
for (const u of ['http://cdn.modrinth.com/x', 'https://evil.com/cdn.modrinth.com', 'https://cdn.modrinth.com.evil.com/x', 'file:///etc/passwd', 'x']) assert(!isAllowedUrl(u), u)
ok('indirme adresi izin listesi (http, benzer alan adı, file:// reddedildi)')
assert.equal(facets({ type: 'mod', mc: '1.21.4', loader: 'fabric', category: 'adventure' }), '[["project_type:mod"],["versions:1.21.4"],["categories:fabric"],["categories:adventure"]]')
assert.equal(facets({ type: 'x', mc: '1.21;evil', loader: 'evil', category: 'A B' }), '[["project_type:mod"]]')
ok('arama filtreleri: geçerli değerler eklenir, geçersizler atılır')
assert.equal(pickVersion([{ id: 'b', version_type: 'beta', files: [1] }, { id: 'r', version_type: 'release', files: [1] }]).id, 'r'); assert.equal(pickVersion([{ id: 'a', version_type: 'alpha', files: [1] }]).id, 'a'); assert.equal(pickVersion([]), null); assert.equal(pickVersion([{ version_type: 'release', files: [] }]), null)
const b = Buffer.from('x'); verifyHash(b, { sha512: sha(b) }); verifyHash(b, { sha1: sha(b, 'sha1') }); assert.throws(() => verifyHash(b, { sha512: 'yanlis' })); assert.throws(() => verifyHash(b, {})); assert.throws(() => verifyHash(b, undefined))
ok('sürüm seçimi (release > beta > alpha) ve hash doğrulama (sha512/sha1, yok/yanlış reddi)')
const s = await search({ query: 'sodium', type: 'mod', sort: 'downloads', offset: 99999 }, async (p: string, q: any) => { assert.equal(p, '/search'); assert.equal(q.index, 'downloads'); assert.equal(q.offset, 1000); return { total_hits: 1, hits: [{ project_id: 'AAAAAAAA', slug: 's', title: 'T', description: 'd', icon_url: 'https://evil.com/i.png', author: 'a', downloads: 5, follows: 1, display_categories: ['optimization', 'fabric'], categories: ['optimization', 'fabric', 'forge'], featured_gallery: 'https://cdn.modrinth.com/g.png', project_type: 'mod' }] } })
assert.deepEqual(s.hits[0].cats, ['optimization']); assert.deepEqual(s.hits[0].loaders, ['fabric', 'forge']); assert.equal(s.hits[0].icon, null); assert.equal(s.hits[0].cover, 'https://cdn.modrinth.com/g.png')
await rejects(project('../etc', async () => ({})), /Geçersiz/)
ok('arama sonucu eşleme (yalnızca cdn.modrinth.com görselleri, offset üst sınırı) ve proje kimliği doğrulaması')

// --- profil + mod kurulumu (sahte API)
const A = Buffer.from('mod-A-jar'), B = Buffer.from('mod-B-jar'), A2 = Buffer.from('mod-A-v2-jar')
const f = (name: string, buf: Buffer, url: string) => ({ primary: true, filename: name, url, hashes: { sha512: sha(buf), sha1: sha(buf, 'sha1') } })
const db: { json: Record<string, any>; bytes: Record<string, Buffer> } = { bytes: { 'https://cdn.modrinth.com/a1.jar': A, 'https://cdn.modrinth.com/b1.jar': B, 'https://cdn.modrinth.com/a2.jar': A2 },
  json: {
    '/project/AAAAAAAA/version["fabric"]["1.21.4"]': [{ id: 'vA1', date_published: '2026-01-01T00:00:00Z', version_type: 'release', version_number: '1.0', files: [f('modA-1.0.jar', A, 'https://cdn.modrinth.com/a1.jar')], dependencies: [{ project_id: 'BBBBBBBB', version_id: 'vB1', dependency_type: 'required' }, { project_id: 'CCCCCCCC', dependency_type: 'optional' }] }],
    '/version/vB1': { id: 'vB1', project_id: 'BBBBBBBB', game_versions: ['1.21.4'], loaders: ['fabric'], version_type: 'release', version_number: '2.0', files: [f('libB-2.0.jar', B, 'https://cdn.modrinth.com/b1.jar')], dependencies: [] },
    '/project/AAAAAAAA': { title: 'Mod A', icon_url: 'https://cdn.modrinth.com/a.png' }, '/project/BBBBBBBB': { title: 'Lib B', icon_url: null },
    '/project/NOPENOPE/version["fabric"]["1.21.4"]': [] } }
const api = { async getJson(p: string, q?: any) { const k = p + (q?.loaders ? q.loaders + q.game_versions : ''); if (!(k in db.json)) throw new Error('404 ' + k); return db.json[k] }, async getBytes(u: string) { if (!(u in db.bytes)) throw new Error('404 ' + u); return db.bytes[u] } }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-')); const c = { root, api }
await rejects(mi.createInstance(c, '  ', '1.21.4', 'fabric'), /Geçersiz/); await rejects(mi.createInstance(c, 'x', '1.21;4', 'fabric'), /Geçersiz/); await rejects(mi.createInstance(c, 'x', '1.21.4', 'evil'), /Geçersiz/)
const { instance: inst } = await mi.createInstance(c, 'Test', '1.21.4', 'fabric'); const mods = path.join(root, 'instances', inst.id, 'mods')
const r1 = await mi.installMod(c, inst.id, 'AAAAAAAA')
assert.deepEqual(r1.installed, ['Mod A', 'Lib B']); assert(fs.existsSync(path.join(mods, 'modA-1.0.jar')) && fs.existsSync(path.join(mods, 'libB-2.0.jar')))
assert.deepEqual(r1.instance.mods.map(m => [m.projectId, m.dep]), [['AAAAAAAA', false], ['BBBBBBBB', true]])
assert.deepEqual(mi.loadAll(c)[0].mods.length, 2)
ok('mod kurulumu: gerekli bağımlılık otomatik kuruldu (isteğe bağlı olan atlandı), kayıt diske yazıldı')
const again = await mi.installMod(c, inst.id, 'AAAAAAAA'); assert.deepEqual(again.installed, []); assert.equal(again.instance.mods.length, 2)
ok('aynı mod ikinci kez kurulmaz')
await mi.toggleMod(c, inst.id, 'AAAAAAAA'); assert(!fs.existsSync(path.join(mods, 'modA-1.0.jar')) && fs.existsSync(path.join(mods, 'modA-1.0.jar.disabled'))); assert.equal(mi.loadAll(c)[0].mods[0].enabled, false)
await mi.toggleMod(c, inst.id, 'AAAAAAAA'); assert(fs.existsSync(path.join(mods, 'modA-1.0.jar')))
ok('etkinleştir/devre dışı bırak (.jar ↔ .jar.disabled)')
db.json['/project/AAAAAAAA/version["fabric"]["1.21.4"]'].unshift({ id: 'vA2', date_published: '2026-02-01T00:00:00Z', version_type: 'release', version_number: '1.1', files: [f('modA-1.1.jar', A2, 'https://cdn.modrinth.com/a2.jar')], dependencies: [] })
db.json['/project/BBBBBBBB/version["fabric"]["1.21.4"]'] = [{ id: 'vB1', date_published: '2026-01-01T00:00:00Z', version_type: 'release', version_number: '2.0', files: [1] }]
const up = await mi.checkUpdates(c, inst.id); assert.deepEqual(up.updates, [{ projectId: 'AAAAAAAA', from: '1.0', to: '1.1' }]); assert.equal(up.failed, 0)
await mi.toggleMod(c, inst.id, 'AAAAAAAA')
const u2 = await mi.updateMod(c, inst.id, 'AAAAAAAA'); assert.equal(u2.instance.mods[0].version, '1.1'); assert(fs.existsSync(path.join(mods, 'modA-1.1.jar.disabled')) && !fs.existsSync(path.join(mods, 'modA-1.0.jar.disabled')) && !fs.existsSync(path.join(mods, 'modA-1.0.jar')))
ok('güncelleme kontrolü ve güncelleme (devre dışı durumu korunur, eski dosya silinir)')
await mi.removeMod(c, inst.id, 'AAAAAAAA'); assert(!fs.existsSync(path.join(mods, 'modA-1.1.jar.disabled'))); assert.equal(mi.loadAll(c)[0].mods.length, 1)
ok('mod kaldırma (.disabled dosya dahil)')
// geri alma: bağımlılık bozuksa hiçbir dosya kalmaz
db.json['/project/AAAAAAAA/version["fabric"]["1.21.4"]'].shift() // vA2 (bağımlılığı yok) kalksın; vA1 bağımlılık ister
const inst2 = (await mi.createInstance(c, 'Bozuk', '1.21.4', 'fabric')).instance; db.bytes['https://cdn.modrinth.com/b1.jar'] = Buffer.from('DEĞİŞTİRİLMİŞ')
await rejects(mi.installMod(c, inst2.id, 'AAAAAAAA'), /doğrulanamadı/)
assert.deepEqual(fs.readdirSync(path.join(root, 'instances', inst2.id, 'mods')), []); assert.equal(mi.loadAll(c).find(x => x.id === inst2.id)!.mods.length, 0)
ok('hash uyuşmazlığı: kurulum iptal, yazılan dosyalar geri alındı, kayıt değişmedi')
await rejects(mi.installMod(c, inst2.id, 'NOPENOPE'), /uyumlu değil/); const van = (await mi.createInstance(c, 'V', '1.21.4', 'vanilla')).instance; await rejects(mi.installMod(c, van.id, 'AAAAAAAA'), /Vanilla/); await rejects(mi.installMod(c, '../x', 'AAAAAAAA'), /Geçersiz/)
ok('uyumsuz mod, Vanilla profil ve geçersiz kimlik reddedildi')
await mi.deleteInstance(c, inst2.id); assert(!fs.existsSync(path.join(root, 'instances', inst2.id))); assert(!mi.loadAll(c).some(x => x.id === inst2.id))
ok('profil silme (klasör ve kayıt)')
// --- mod paketi (.mrpack)
const M1 = Buffer.from('pack-mod-1'), M2 = Buffer.from('server-only')
const idx = (extra: any[] = []) => Buffer.from(JSON.stringify({ formatVersion: 1, game: 'minecraft', name: 'Süper Paket', dependencies: { minecraft: '1.20.1', 'fabric-loader': '0.15.0' }, files: [
  { path: 'mods/one.jar', hashes: { sha1: sha(M1, 'sha1'), sha512: sha(M1) }, downloads: ['https://cdn.modrinth.com/p1.jar'], env: { client: 'required' } },
  { path: 'mods/srv.jar', hashes: { sha1: sha(M2, 'sha1') }, downloads: ['https://cdn.modrinth.com/p2.jar'], env: { client: 'unsupported' } }, ...extra] }))
const pack = (files: Record<string, Buffer>) => { const zb = zip(files); db.bytes['https://cdn.modrinth.com/pack.mrpack'] = zb; db.json['/project/PPPPPPPP/version'] = [{ id: 'vP1', version_type: 'release', version_number: '1', files: [{ primary: true, filename: 'p.mrpack', url: 'https://cdn.modrinth.com/pack.mrpack', hashes: { sha512: sha(zb) } }] }] }
db.json['/project/PPPPPPPP'] = { title: 'Süper', icon_url: 'https://cdn.modrinth.com/pack.png' }
db.bytes['https://cdn.modrinth.com/p1.jar'] = M1; db.bytes['https://cdn.modrinth.com/p2.jar'] = M2
pack({ 'modrinth.index.json': idx(), 'overrides/config/a.txt': Buffer.from('A'), 'client-overrides/config/b.txt': Buffer.from('B') })
const pk = (await mi.installModpack(c, 'PPPPPPPP')).instance; const pd = path.join(root, 'instances', pk.id)
assert.equal(pk.icon, 'https://cdn.modrinth.com/pack.png'); assert.equal(mi.loadAll(c).find(x => x.id === pk.id)!.icon, 'https://cdn.modrinth.com/pack.png'); assert.equal(mi.profileDir(c, pk.id), path.join(root, 'instances', pk.id)); assert.throws(() => mi.profileDir(c, '../x'))
assert.equal(pk.name, 'Süper Paket'); assert.equal(pk.loader, 'fabric'); assert.equal(pk.mc, '1.20.1'); assert.equal(pk.mods.length, 1); assert.equal(pk.mods[0].title, 'one')
assert.equal(fs.readFileSync(path.join(pd, 'mods', 'one.jar'), 'utf8'), 'pack-mod-1'); assert(!fs.existsSync(path.join(pd, 'mods', 'srv.jar')))
assert.equal(fs.readFileSync(path.join(pd, 'config', 'a.txt'), 'utf8'), 'A'); assert.equal(fs.readFileSync(path.join(pd, 'config', 'b.txt'), 'utf8'), 'B')
ok('mod paketi: profil oluştu (fabric 1.20.1), indirmeler doğrulandı, sunucuya özel dosya atlandı, overrides açıldı')
const before = fs.readdirSync(path.join(root, 'instances')).length
for (const [why, extra, re] of [['yol kaçışı', [{ path: '../../evil.jar', hashes: { sha1: sha(M1, 'sha1') }, downloads: ['https://cdn.modrinth.com/p1.jar'] }], /Güvensiz/], ['izin verilmeyen adres', [{ path: 'mods/x.jar', hashes: { sha1: sha(M1, 'sha1') }, downloads: ['https://evil.com/x.jar'] }], /güvenli indirme/], ['yanlış hash', [{ path: 'mods/y.jar', hashes: { sha1: 'abc' }, downloads: ['https://cdn.modrinth.com/p1.jar'] }], /doğrulanamadı/]] as const) {
  pack({ 'modrinth.index.json': idx([...extra]) }); await rejects(mi.installModpack(c, 'PPPPPPPP'), re); assert.equal(fs.readdirSync(path.join(root, 'instances')).length, before, why)
}
ok('kötü niyetli paketler (yol kaçışı, izin dışı adres, yanlış hash) reddedildi; yarım profil klasörü kalmadı')
pack({ 'overrides/x.txt': Buffer.from('x') }); await rejects(mi.installModpack(c, 'PPPPPPPP'), /dizin dosyası/)
pack({ 'modrinth.index.json': idx(), '../../evil.txt': Buffer.from('x') }); const pk2 = (await mi.installModpack(c, 'PPPPPPPP')).instance; assert(!fs.existsSync(path.join(root, 'evil.txt'))); await mi.deleteInstance(c, pk2.id)
ok('dizin dosyası olmayan paket reddedildi; "../" adlı zip girdisi dışarı yazmadı')
fs.writeFileSync(path.join(root, 'instances.json'), '{bozuk'); assert.deepEqual(mi.loadAll(c), [])
ok('bozuk instances.json boş listeye düşer')
