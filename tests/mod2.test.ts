import crypto from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'
import * as mi from '@E/modinstall.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const sha = (b: Buffer) => crypto.createHash('sha512').update(b).digest('hex'); const A1 = Buffer.from('a1'), A2 = Buffer.from('a2')
const f = (name: string, b: Buffer, url: string) => ({ primary: true, filename: name, url, hashes: { sha512: sha(b) }, size: b.length })
const v = (id: string, num: string, type: string, name: string, b: Buffer, url: string, extra: any = {}) => ({ id, version_number: num, version_type: type, date_published: '2026-01-02T00:00:00Z', game_versions: ['1.21.4', '1.21.3'], loaders: ['fabric'], project_id: 'AAAAAAAA', files: [f(name, b, url)], dependencies: [], ...extra })
const db: any = { '/project/AAAAAAAA/version["fabric"]["1.21.4"]': [v('vB2', '1.2-beta', 'beta', 'a-1.2.jar', A2, 'https://cdn.modrinth.com/a2.jar'), v('vA2', '1.1', 'release', 'a-1.1.jar', A2, 'https://cdn.modrinth.com/a2.jar'), v('vA1', '1.0', 'release', 'a-1.0.jar', A1, 'https://cdn.modrinth.com/a1.jar')],
  '/version/vA1': v('vA1', '1.0', 'release', 'a-1.0.jar', A1, 'https://cdn.modrinth.com/a1.jar'), '/version/vOther': v('vOther', '9', 'release', 'x.jar', A1, 'https://cdn.modrinth.com/a1.jar', { project_id: 'ZZZZZZZZ' }),
  '/version/vOld': v('vOld', '0.5', 'release', 'o.jar', A1, 'https://cdn.modrinth.com/a1.jar', { game_versions: ['1.20.1'] }), '/version/vForge': v('vForge', '1', 'release', 'f.jar', A1, 'https://cdn.modrinth.com/a1.jar', { loaders: ['forge'] }), '/project/AAAAAAAA': { title: 'Mod A' },
  '/project/PPPPPPPP/version': [{ id: 'pk2', version_number: '2', version_type: 'release', date_published: '2026-02-01T00:00:00Z', game_versions: ['1.21.4'], loaders: ['fabric'], files: [{ filename: 'p2.mrpack', url: 'https://cdn.modrinth.com/p2', hashes: {} }] }, { id: 'jar', version_number: '0', version_type: 'release', files: [{ filename: 'x.jar', url: 'https://cdn.modrinth.com/x', hashes: {} }] }] }
const bytes: Record<string, Buffer> = { 'https://cdn.modrinth.com/a1.jar': A1, 'https://cdn.modrinth.com/a2.jar': A2 }
const api = { async getJson(p: string, q?: any) { const k = p + (q?.loaders ? q.loaders + q.game_versions : ''); if (!(k in db)) throw new Error('404 ' + k); return db[k] }, async getBytes(u: string) { if (!(u in bytes)) throw new Error('404 ' + u); return bytes[u] } }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'm2-')); const c = { root, api }
const inst = (await mi.createInstance(c, 'T', '1.21.4', 'fabric')).instance
const lv = await mi.listVersions(c, 'mod', 'AAAAAAAA', inst.id)
assert.deepEqual(lv.versions.map(x => [x.id, x.number, x.type, x.date]), [['vB2', '1.2-beta', 'beta', '2026-01-02'], ['vA2', '1.1', 'release', '2026-01-02'], ['vA1', '1.0', 'release', '2026-01-02']]); assert.equal(lv.recommended, 'vA2'); assert.deepEqual(lv.versions[0].mc, ['1.21.4', '1.21.3'])
const lp = await mi.listVersions(c, 'pack', 'PPPPPPPP'); assert.deepEqual(lp.versions.map(x => x.id), ['pk2']); assert.equal(lp.recommended, 'pk2')
await rejects(mi.listVersions(c, 'mod', '../x', inst.id), /Geçersiz/); await rejects(mi.listVersions(c, 'mod', 'AAAAAAAA', 'yok'), /Profil bulunamadı|Geçersiz/)
ok('sürüm listesi: profile uyumlu sürümler (tür, tarih, Minecraft sürümleri), önerilen = en yeni kararlı; pakette yalnızca .mrpack içerenler')
const r = await mi.installMod(c, inst.id, 'AAAAAAAA', 'vA1'); assert.equal(r.instance.mods[0].version, '1.0'); assert(fs.existsSync(path.join(root, 'instances', inst.id, 'mods', 'a-1.0.jar')))
ok('seçilen (eski) sürüm kurulur: önerilen yerine 1.0')
const inst2 = (await mi.createInstance(c, 'T2', '1.21.4', 'fabric')).instance
await rejects(mi.installMod(c, inst2.id, 'AAAAAAAA', 'vOther'), /uyumlu değil/); await rejects(mi.installMod(c, inst2.id, 'AAAAAAAA', 'vOld'), /uyumlu değil/); await rejects(mi.installMod(c, inst2.id, 'AAAAAAAA', 'vForge'), /uyumlu değil/); await rejects(mi.installMod(c, inst2.id, 'AAAAAAAA', '../x'), /Geçersiz/)
assert.equal(mi.loadAll(c).find(x => x.id === inst2.id)!.mods.length, 0); assert.deepEqual(fs.readdirSync(path.join(root, 'instances', inst2.id, 'mods')), [])
ok('uyumsuz seçim reddedilir: başka projenin sürümü, başka Minecraft sürümü, başka loader, geçersiz kimlik; hiçbir dosya yazılmaz')
await rejects(mi.installModpack(c, 'PPPPPPPP', 'bilinmeyen'), /bulunamadı/); await rejects(mi.installModpack(c, 'PPPPPPPP', 'jar'), /bulunamadı/)
ok('mod paketi: bilinmeyen veya .mrpack içermeyen sürüm seçimi reddedilir')
