import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import * as mi from '@E/modinstall.ts'
import * as pp from '@E/profilepack.ts'
import { ZipWriter } from '@E/zipwrite.ts'
import { readZip } from '@E/zip.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const api = { async getJson() { throw new Error('ağ kullanılmamalı') }, async getBytes() { throw new Error('ağ kullanılmamalı') } }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-')), c = { root, api }, dirOf = (id: string) => path.join(root, 'instances', id)
const { instance: a } = await mi.createInstance(c, 'PvP', '1.21.4', 'fabric', '0.16.9'); assert.equal(a.loaderVersion, '0.16.9')
await rejects(mi.createInstance(c, 'V', '1.21.4', 'vanilla', '1.0'), /yükleyici sürümü/); await rejects(mi.createInstance(c, 'X', '1.21.4', 'fabric', '../x'), /yükleyici sürümü/)
const van = (await mi.createInstance(c, 'Vanilla', '1.20.1', 'vanilla')).instance; assert.equal(van.loaderVersion, undefined)
ok('profil oluşturma: ad, Minecraft sürümü, yükleyici ve yükleyici sürümü; geçersiz/uyumsuz değerler reddedilir')
let u = (await mi.updateInstance(c, a.id, { name: ' Survival ', ramMb: 6144, javaPath: 'C:\\Java\\bin\\java.exe', loaderVersion: '0.17.0' })).instance
assert.deepEqual([u.name, u.ramMb, u.javaPath, u.loaderVersion], ['Survival', 6144, 'C:\\Java\\bin\\java.exe', '0.17.0']); assert.equal(mi.loadAll(c).find(x => x.id === a.id)!.ramMb, 6144)
u = (await mi.updateInstance(c, a.id, { ramMb: null, javaPath: '', loaderVersion: '' })).instance; assert.deepEqual([u.ramMb, u.javaPath, u.loaderVersion], [undefined, undefined, undefined])
await rejects(mi.updateInstance(c, a.id, { name: '  ' }), /boş/); await rejects(mi.updateInstance(c, a.id, { ramMb: 100 }), /RAM/); await rejects(mi.updateInstance(c, a.id, { ramMb: 'x' }), /RAM/); await rejects(mi.updateInstance(c, a.id, { javaPath: 'java.sh' }), /\.exe/); await rejects(mi.updateInstance(c, van.id, { loaderVersion: '1.0' }), /yükleyici sürümü/); await rejects(mi.updateInstance(c, '../x', { name: 'a' }), /Geçersiz/)
ok('profil düzenleme: ad, RAM, Java yolu, yükleyici sürümü (temizlenebilir); sınır ve tür dışı değerler reddedilir; Minecraft sürümü/yükleyici türü değişmez')
const A = dirOf(a.id); fs.mkdirSync(path.join(A, 'saves/Dunya1'), { recursive: true }); fs.writeFileSync(path.join(A, 'saves/Dunya1/level.dat'), 'dünya'); fs.writeFileSync(path.join(A, 'options.txt'), 'renderDistance:12\n'); fs.writeFileSync(path.join(A, 'mods/a.jar'), 'jar-a'); fs.mkdirSync(path.join(A, 'logs'), { recursive: true }); fs.writeFileSync(path.join(A, 'logs/latest.log'), 'günlük'); fs.mkdirSync(path.join(A, 'shaderpacks'), { recursive: true }); fs.writeFileSync(path.join(A, 'shaderpacks/s.zip'), 'shader')
const all = mi.loadAll(c); all.find(x => x.id === a.id)!.mods.push({ projectId: 'AAAAAAAA', versionId: 'v1', title: 'Mod A', version: '1.0', file: 'a.jar', icon: null, enabled: true, dep: false }, { projectId: 'GONEGONE', versionId: 'v', title: 'Eksik', version: '1', file: 'eksik.jar', icon: null, enabled: true, dep: false })
all.find(x => x.id === a.id)!.content = [{ kind: 'shader', projectId: 'SSSSSSSS', versionId: 'v', title: 'Shader', version: '1', file: 's.zip', icon: null }]; mi.commit(c, all)
const d = (await mi.duplicateInstance(c, a.id)).instance
assert.notEqual(d.id, a.id); assert.match(d.name, /kopya/); assert.equal(fs.readFileSync(path.join(dirOf(d.id), 'saves/Dunya1/level.dat'), 'utf8'), 'dünya'); assert.equal(d.mods.length, 2)
fs.writeFileSync(path.join(dirOf(d.id), 'options.txt'), 'DEĞİŞTİ'); assert.equal(fs.readFileSync(path.join(A, 'options.txt'), 'utf8'), 'renderDistance:12\n'); await mi.deleteInstance(c, d.id); assert(!fs.existsSync(dirOf(d.id))); assert(fs.existsSync(path.join(A, 'mods/a.jar')))
ok('profil çoğaltma: tüm dosyalar (dünyalar dahil) kopyalanır, kopya bağımsızdır; kopyayı silmek aslını etkilemez')
const zf = path.join(root, 'out.zip'); const e1 = await pp.exportProfile(c, a.id, zf, false); let names = readZip(fs.readFileSync(zf)).map(e => e.name)
assert(names.includes('profile.json') && names.includes('files/mods/a.jar') && names.includes('files/options.txt') && names.includes('files/shaderpacks/s.zip')); assert(!names.some(x => x.includes('saves') || x.includes('logs'))); assert.equal(e1.files, 3)
const meta = JSON.parse(readZip(fs.readFileSync(zf)).find(e => e.name === 'profile.json')!.read().toString()); assert.equal(meta.format, 1); assert.equal(meta.javaPath, undefined); assert.equal(meta.mods.length, 2)
await pp.exportProfile(c, a.id, zf, true); names = readZip(fs.readFileSync(zf)).map(e => e.name); assert(names.includes('files/saves/Dunya1/level.dat')); assert(!names.some(x => x.includes('logs')))
ok('dışa aktarma: profil bilgisi + dosyalar; dünyalar yalnızca istenirse; günlükler hiçbir zaman; makineye özel Java yolu yazılmaz')
await pp.exportProfile(c, a.id, zf, true); const imp = (await pp.importProfile(c, zf)).instance
assert.notEqual(imp.id, a.id); assert.equal(imp.mc, '1.21.4'); assert.equal(imp.loader, 'fabric'); assert.deepEqual(imp.mods.map(m => m.file), ['a.jar']); assert.equal(imp.content?.[0].file, 's.zip')
assert.equal(fs.readFileSync(path.join(dirOf(imp.id), 'saves/Dunya1/level.dat'), 'utf8'), 'dünya'); assert.equal(fs.readFileSync(path.join(dirOf(imp.id), 'mods/a.jar'), 'utf8'), 'jar-a'); assert.equal(mi.loadAll(c).filter(x => x.mc === '1.21.4').length, 2)
ok('içe aktarma: yeni kimlikli bağımsız profil, dosyalar ve kayıtlar geri gelir; dosyası olmayan mod kaydı ayıklanır')
const bad = (name: string, build: (z: ZipWriter) => void) => { const f = path.join(root, name); const z = new ZipWriter(f); build(z); z.finish(); return f }
const meta1 = Buffer.from(JSON.stringify({ format: 1, name: 'K', mc: '1.21.4', loader: 'fabric', mods: [] }))
const before = fs.readdirSync(path.join(root, 'instances')).length, outside = path.join(root, 'evil.txt')
await rejects(pp.importProfile(c, bad('t1.zip', z => { z.add('profile.json', meta1); z.add('files/../../evil.txt', Buffer.from('x')) })), /Güvensiz/); assert(!fs.existsSync(outside)); assert.equal(fs.readdirSync(path.join(root, 'instances')).length, before)
await rejects(pp.importProfile(c, bad('t2.zip', z => z.add('files/x', Buffer.from('x')))), /Geçerli bir TankClient profil/)
await rejects(pp.importProfile(c, bad('t3.zip', z => z.add('profile.json', Buffer.from(JSON.stringify({ format: 2, name: 'K', mc: '1.21.4', loader: 'fabric' }))))), /Desteklenmeyen/)
await rejects(pp.importProfile(c, bad('t4.zip', z => z.add('profile.json', Buffer.from(JSON.stringify({ format: 1, name: 'K', mc: '1.21.4', loader: 'hack' }))))), /geçersiz/)
await rejects(pp.importProfile(c, bad('t5.zip', z => z.add('profile.json', Buffer.from('{bozuk')))), /okunamadı/); fs.writeFileSync(path.join(root, 't6.zip'), 'zip değil bu'); await rejects(pp.importProfile(c, path.join(root, 't6.zip')), /zip/)
assert.equal(fs.readdirSync(path.join(root, 'instances')).length, before)
ok('güvenli içe aktarma: "../" ile dışarı yazma, profil bilgisi yok/bozuk/yeni sürüm/geçersiz yükleyici, zip olmayan dosya reddedilir; yarım profil klasörü kalmaz')
