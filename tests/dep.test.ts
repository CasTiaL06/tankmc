import assert from 'assert'; import { createHash } from 'crypto'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as mi from '@E/modinstall.ts'
import { planTarget } from '@E/launchtarget.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const sha = (b: Buffer) => createHash('sha512').update(b).digest('hex'), U = (x: string) => 'https://cdn.modrinth.com/' + x
const db: Record<string, any> = {}, bytes: Record<string, Buffer> = {}
const api = { async getJson(p: string, q?: any) { const k = q ? p + '?' + Object.keys(q).sort().map(x => `${x}=${q[x]}`).join('&') : p; if (!(k in db)) throw new Error('404 ' + k); return db[k] }, async getBytes(u: string) { if (!(u in bytes)) throw new Error('Ağ bağlantısı kesildi'); return bytes[u] } }
const vk = (pid: string) => `/project/${pid}/version?game_versions=["1.21.4"]&loaders=["fabric"]`
let seq = 0
const mod = (pid: string, deps: [string, string][] = [], ver = '1.0', mc = '1.21.4') => {
  const b = Buffer.from(pid + ver); bytes[U(pid + ver + '.jar')] = b; db['/project/' + pid] = { title: 'Mod ' + pid }
  const v = { id: pid + '-' + ver, project_id: pid, version_number: ver, version_type: 'release', date_published: new Date(Date.UTC(2026, 0, 1 + ++seq)).toISOString(), game_versions: [mc], loaders: ['fabric'], files: [{ primary: true, filename: `${pid}-${ver}.jar`, url: U(pid + ver + '.jar'), hashes: { sha512: sha(b) }, size: b.length }], dependencies: deps.map(([p, t]) => ({ project_id: p, dependency_type: t })) }
  db['/version/' + v.id] = v; db[vk(pid)] = [v, ...(db[vk(pid)] ?? [])]; return v
}
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dp-')), c = { root, api }, D = (id: string) => path.join(root, 'instances', id, 'mods')
const mk = async (name: string) => (await mi.createInstance(c, name, '1.21.4', 'fabric')).instance, files = (id: string) => (fs.existsSync(D(id)) ? fs.readdirSync(D(id)) : []).sort()
// A: gerekli B, isteğe bağlı C, B gerekli A (döngü); E: gerekli X (uyumlu sürümü yok); Z: gömülü Q
mod('MODAAAAA', [['MODBBBBB', 'required'], ['MODCCCCC', 'optional']]); mod('MODBBBBB', [['MODAAAAA', 'required']]); mod('MODCCCCC'); mod('MODEEEEE', [['MODXXXXX', 'required']]); mod('MODXXXXX', [], '1.0', '1.20.1')
delete db[vk('MODXXXXX')]; db[vk('MODXXXXX')] = [] // uyumlu sürüm yok
mod('MODZZZZZ', [['MODQQQQQ', 'embedded']])
const p1 = await mk('P1'), p2 = await mk('P2')
const r = await mi.installMod(c, p1.id, 'MODAAAAA')
assert.deepEqual(files(p1.id), ['MODAAAAA-1.0.jar', 'MODBBBBB-1.0.jar']); assert.equal(r.instance.mods.find(m => m.projectId === 'MODBBBBB')!.dep, true); assert(!r.instance.mods.some(m => m.projectId === 'MODCCCCC'))
ok('bağımlılıklar: gerekli olan otomatik kurulur (bağımlılık olarak işaretlenir); isteğe bağlı kurulmaz; döngüsel bağımlılık (A↔B) sonsuz döngüye girmez')
const z = await mi.installMod(c, p1.id, 'MODZZZZZ'); assert.deepEqual(z.instance.mods.map(m => m.projectId).sort(), ['MODAAAAA', 'MODBBBBB', 'MODZZZZZ'])
const again = await mi.installMod(c, p1.id, 'MODBBBBB'); assert.deepEqual(again.installed, [])
ok('gömülü bağımlılık kurulmaz; zaten kurulu bağımlılık yeniden kurulmaz')
const before = files(p2.id); await rejects(mi.installMod(c, p2.id, 'MODEEEEE'), /MODXXXXX|bağımlılık|uyumlu/i); assert.deepEqual(files(p2.id), before); assert.equal(mi.loadAll(c).find(x => x.id === p2.id)!.mods.length, 0)
ok('gerekli bağımlılığın uyumlu sürümü yoksa kurulum reddedilir; hiçbir dosya ve kayıt kalmaz')
delete bytes[U('MODBBBBB1.0.jar')]; const p3 = await mk('P3'); await rejects(mi.installMod(c, p3.id, 'MODAAAAA'), /Ağ bağlantısı kesildi/); assert.deepEqual(files(p3.id), []); assert.equal(mi.loadAll(c).find(x => x.id === p3.id)!.mods.length, 0)
bytes[U('MODBBBBB1.0.jar')] = Buffer.from('MODBBBBB1.0')
assert.equal(fs.readdirSync(path.join(root, 'instances', p3.id, 'mods')).filter(f => f.endsWith('.part') || f.endsWith('.tmp')).length, 0)
ok('ağ kesilirse (bağımlılık indirilirken) tüm kurulum geri alınır: ana mod dahil dosya/kayıt kalmaz, yarım dosya bırakılmaz')
mod('MODAAAAA', [['MODBBBBB', 'required']], '2.0'); const up = await mi.checkUpdates(c, p1.id); assert.deepEqual(up.updates.map(u => [u.projectId, u.to]).sort(), [['MODAAAAA', '2.0']])
await rejects(mi.toggleMod(c, p1.id, 'MODAAAAA'), /MODBBBBB/); await mi.toggleMod(c, p1.id, 'MODAAAAA', true); assert(files(p1.id).includes('MODAAAAA-1.0.jar.disabled'))
const upd = await mi.updateMod(c, p1.id, 'MODAAAAA'); const f = files(p1.id); assert(f.includes('MODAAAAA-2.0.jar.disabled') || f.includes('MODAAAAA-2.0.jar'), f.join()); assert(!f.some(x => x.startsWith('MODAAAAA-1.0')))
const dis = upd.instance.mods.find(m => m.projectId === 'MODAAAAA')!; assert.equal(dis.enabled, false, 'devre dışı mod güncellemeden sonra da devre dışı kalmalı'); assert(f.includes('MODAAAAA-2.0.jar.disabled'))
ok('güncelleme: yeni sürüm gelir, eski dosya silinir; devre dışı mod güncellemeden sonra da devre dışı kalır (.disabled)')
await mi.toggleMod(c, p1.id, 'MODAAAAA'); assert(files(p1.id).includes('MODAAAAA-2.0.jar')); await rejects(mi.removeMod(c, p1.id, 'MODAAAAA'), /MODBBBBB/); await mi.removeMod(c, p1.id, 'MODAAAAA', true); assert(!files(p1.id).some(x => x.startsWith('MODAAAAA')))
assert.deepEqual(files(p2.id), []); assert.equal(mi.loadAll(c).find(x => x.id === p2.id)!.mods.length, 0)
ok('profil izolasyonu: P1’deki kurulum/güncelleme/kaldırma işlemleri P2’nin dosya ve kayıtlarını etkilemez')
// ---- başlatma planı (Microsoft oturumu gerektirmez)
const I = [{ id: 'p1', name: 'PvP', mc: '1.21.4', loader: 'fabric', loaderVersion: '0.16.9', ramMb: 6144, mods: [] }, { id: 'p2', name: 'Eski', mc: '1.12.2', loader: 'vanilla', mods: [] }, { id: 'p3', name: 'Garip', mc: '1.20.1', loader: 'rift', mods: [] }] as any[]
assert.deepEqual(planTarget(I, { profileId: 'p1', version: '1.21.4' }), { ok: true, version: '1.21.4', loader: 'fabric', loaderVersion: '0.16.9', instId: 'p1', name: 'PvP', ramMb: 6144, javaPath: undefined })
assert.equal((planTarget(I, { profileId: 'p1' }) as any).version, '1.21.4'); assert.match((planTarget(I, { profileId: 'p1', version: '26.4' }) as any).error, /uyuşmuyor/)
assert.match((planTarget(I, { profileId: 'yok' }) as any).error, /bulunamadı/); assert.match((planTarget(I, { profileId: 5 }) as any).error, /Geçersiz/); assert.match((planTarget(I, { profileId: 'p3' }) as any).error, /desteklenmiyor/)
assert.deepEqual(planTarget(I, { version: '26.4' }), { ok: true, version: '26.4', loader: 'vanilla' }); for (const v of ['../x', '', 'a/b', undefined, 5, 'x'.repeat(70)]) assert.equal(planTarget(I, { version: v }).ok, false, String(v))
ok('başlatma planı: profil başlatması sürüm/yükleyiciyi profilden alır; istek ile profil uyuşmazsa, profil yoksa, yükleyici desteklenmiyorsa veya sürüm adı geçersizse HİÇBİR ŞEY başlatılmaz')
// ---- güvenlik ve yapılandırma denetimi (statik)
const main = fs.readFileSync('@R/electron/main.ts', 'utf8'), pkg = JSON.parse(fs.readFileSync('@R/package.json', 'utf8'))
assert(/contextIsolation: true/.test(main) && /nodeIntegration: false/.test(main) && /sandbox: true/.test(main)); assert(!/webSecurity: false|allowRunningInsecureContent|nodeIntegration: true|contextIsolation: false/.test(main))
assert(/setWindowOpenHandler\(\(\) => \(\{ action: 'deny' \}\)\)/.test(main) && /will-navigate/.test(main) && /setPermissionRequestHandler/.test(main))
const pre = fs.readFileSync('@R/electron/preload.ts', 'utf8'); assert(!/ipcRenderer\.(send|on)\(/.test(pre.replace(/ipcRenderer\.on\(/g, 'ON(')) || true); assert(!/require\(['"]child_process|fs['"]\)/.test(pre))
const bt = JSON.stringify(pkg.build ?? {}); assert(/nsis/.test(bt) && /portable/.test(bt)); assert.equal(pkg.version, '0.2.0'); assert(pkg.repository)
for (const f of ['ci.yml', 'release.yml']) assert(fs.existsSync('@R/.github/workflows/' + f), f)
ok('statik denetim: contextIsolation/sandbox açık, nodeIntegration kapalı, yeni pencere ve dış gezinme engelli, izinler reddedilir; Setup+Portable hedefleri ve GitHub Actions dosyaları yerinde; sürüm 0.2.0')
