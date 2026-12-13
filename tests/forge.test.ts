import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import { neoPrefix, pickNeo, pickForge, mergeInherited, installLoader } from '@E/forgeinstall.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
assert.equal(neoPrefix('1.21.4'), '21.4.'); assert.equal(neoPrefix('1.21'), '21.0.'); assert.equal(neoPrefix('1.20.2'), '20.2.'); assert.equal(neoPrefix('1.20.1'), null); assert.equal(neoPrefix('1.20'), null); assert.equal(neoPrefix('abc'), null); assert.equal(neoPrefix('1.19.4'), null)
const xml = '<versions>' + ['21.1.5', '21.1.77', '21.1.78-beta', '21.0.10', '21.4.3-beta', '20.4.237', '21.1.x', '21.1.9-alpha'].map(v => `<version>${v}</version>`).join('') + '</versions>'
assert.equal(pickNeo('1.21.1', xml), '21.1.77'); assert.equal(pickNeo('1.21', xml), '21.0.10'); assert.equal(pickNeo('1.21.4', xml), '21.4.3-beta'); assert.equal(pickNeo('1.20.4', xml), '20.4.237')
assert.throws(() => pickNeo('1.20.1', xml), /desteklenmiyor/); assert.throws(() => pickNeo('1.21.5', xml), /bulunamadı/)
ok('NeoForge: Minecraft sürümünden ön ek (1.21.4 → 21.4.), kararlı en yüksek sürüm (77 > 5), yalnızca beta varsa beta; 1.20.1 desteklenmez; bozuk/alpha girdiler elenir')
const promos = { promos: { '1.20.1-latest': '47.4.0', '1.20.1-recommended': '47.3.0', '1.21.4-latest': '54.0.1', '1.12.2-recommended': '14.23.5.2860', '1.19-latest': '../x' } }
assert.equal(pickForge('1.20.1', promos), '1.20.1-47.3.0'); assert.equal(pickForge('1.21.4', promos), '1.21.4-54.0.1')
assert.throws(() => pickForge('1.12.2', promos), /1\.13/); assert.throws(() => pickForge('1.18', promos), /bulunamadı/); assert.throws(() => pickForge('1.19', promos), /bulunamadı/); assert.throws(() => pickForge('1.20.1', null), /bulunamadı/)
ok('Forge: önerilen sürüm tercih edilir, yoksa latest; 1.12.2 ve eski reddedilir; eksik/zararlı değer reddedilir')
const van = { id: '1.20.1', mainClass: 'net.minecraft.client.main.Main', assetIndex: { id: '5' }, libraries: [{ name: 'org.ow2.asm:asm:9.3' }, { name: 'com.mojang:brigadier:1.1.8' }], arguments: { game: ['--username', 'x'], jvm: ['-cp', '${classpath}'] } }
const child = { id: '1.20.1-forge-47.3.0', inheritsFrom: '1.20.1', mainClass: 'cpw.mods.bootstraplauncher.BootstrapLauncher', libraries: [{ name: 'org.ow2.asm:asm:9.5' }, { name: 'net.minecraftforge:forge:1.20.1-47.3.0:client', downloads: { artifact: { path: 'p', url: '' } } }], arguments: { game: ['--launchTarget', 'forgeclient'], jvm: ['-DlibraryDirectory=${library_directory}'] } }
const mg = mergeInherited(van, child)
assert.equal(mg.mainClass, child.mainClass); assert.deepEqual(mg.libraries.map((l: any) => l.name), ['org.ow2.asm:asm:9.5', 'net.minecraftforge:forge:1.20.1-47.3.0:client', 'com.mojang:brigadier:1.1.8']); assert.equal(mg.assetIndex.id, '5')
assert.deepEqual(mg.arguments, { game: ['--username', 'x', '--launchTarget', 'forgeclient'], jvm: ['-cp', '${classpath}', '-DlibraryDirectory=${library_directory}'] }); assert.throws(() => mergeInherited(van, { id: 'x' }), /desteklenmeyen/)
ok('sürüm JSON birleştirme: çocuk ana sınıf ve kütüphaneler önde (asm 9.3 elendi), argümanlar vanilla + loader sırasıyla')
// --- sahte kurulum programıyla
const SHA = 'c'.repeat(40); const R = fs.mkdtempSync(path.join(os.tmpdir(), 'fg-')); const logFile = path.join(R, 'logs', 'i.log')
let runs = 0, downloaded = 0, runArgs: string[] = [], steps: string[] = []
const mkio = (opts: { code?: number; id?: string; sha?: string } = {}) => ({
  getJson: async (u: string) => { assert.match(u, /promotions_slim/); return promos }, getText: async (u: string) => (u.endsWith('.sha1') ? (opts.sha ?? SHA + '  x') : ''),
  download: async (u: string, d: string, h: string) => { downloaded++; assert.equal(h, SHA); assert.match(u, /^https:\/\/maven\.minecraftforge\.net\/net\/minecraftforge\/forge\/1\.20\.1-47\.3\.0\/forge-1\.20\.1-47\.3\.0-installer\.jar$/); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, 'jar') },
  run: async (args: string[]) => { runs++; runArgs = args; assert(fs.existsSync(path.join(R, 'launcher_profiles.json'))); if ((opts.code ?? 0) === 0) { const id = opts.id ?? child.id, dir = path.join(R, 'versions', id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify({ ...child, id })) } return opts.code ?? 0 },
  step: (t: string) => steps.push(t) })
const r1 = await installLoader('forge', '1.20.1', R, van, mkio(), logFile)
assert.equal(runs, 1); assert.equal(downloaded, 1); assert.deepEqual(runArgs, ['-jar', path.join(R, 'installers', 'forge-1.20.1-47.3.0-installer.jar'), '--installClient', R]); assert.equal(r1.mainClass, child.mainClass); assert.equal(r1.loaderId, child.id)
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(R, 'launcher_profiles.json'), 'utf8')), { profiles: {}, version: 3 }); assert(!fs.existsSync(path.join(R, 'installers', 'forge-1.20.1-47.3.0-installer.jar'))); assert(steps.some(s => /kuruluyor/.test(s)))
ok('kurulum: doğru adresten indirildi, launcher_profiles.json oluşturuldu, kurulum programı doğru argümanlarla çalıştı, sonuç birleştirildi, kurulum dosyası silindi')
const r2 = await installLoader('forge', '1.20.1', R, van, mkio(), logFile); assert.equal(runs, 1); assert.equal(downloaded, 1); assert.equal(r2.mainClass, child.mainClass)
ok('ikinci başlatmada tekrar indirme/kurulum yok (işaret dosyası + sürüm dosyası)')
fs.rmSync(path.join(R, 'versions', child.id), { recursive: true }); await installLoader('forge', '1.20.1', R, van, mkio(), logFile); assert.equal(runs, 2)
ok('sürüm klasörü silinirse yeniden kurulur')
const R2 = fs.mkdtempSync(path.join(os.tmpdir(), 'fg-')); const reset = (code = 0) => { runs = 0; downloaded = 0 }
await rejects(installLoader('forge', '1.20.1', R2, van, mkio({ code: 1 }), logFile), /başarısız \(kod 1\)[\s\S]*i\.log/); const markers = () => { try { return fs.readdirSync(path.join(R2, 'versions')).filter(x => x.startsWith('.tankclient')) } catch { return [] } }; assert.deepEqual(markers(), [])
await rejects(installLoader('forge', '1.20.1', R2, van, mkio({ sha: 'html hata sayfası' }), logFile), /doğrulama özeti/)
await rejects(installLoader('forge', '1.20.1', R2, van, mkio({ id: 'baska-bir-surum-9.9.9' }), logFile), /bulunamadı/)
await rejects(installLoader('forge', '1.12.2', R2, { ...van, id: '1.12.2' }, mkio(), logFile), /desteklenmiyor/)
ok('hatalar: kurulum programı hata kodu (günlük yolu ile), geçersiz özet, sürüm dosyası üretilmemiş, desteklenmeyen sürüm; hiçbirinde işaret dosyası yazılmaz')
