import assert from 'assert'
import { kindOf, mapManifest, legacyAssetPlan } from '@E/versions.ts'
import { neoToMc, forgeList, neoList, supportedGames, loaderVersions } from '@E/loaderinfo.ts'
import { pickLoader, applyLoader } from '@E/loaders.ts'
import { pickNeo, installLoader } from '@E/forgeinstall.ts'
import fs from 'fs'; import os from 'os'; import path from 'path'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const rejects = async (p: Promise<unknown>, re: RegExp) => { try { await p } catch (e) { assert(re.test((e as Error).message), (e as Error).message); return } assert.fail('hata bekleniyordu: ' + re) }
const K: [string, string, string][] = [['1.21.4', 'release', 'release'], ['b1.7.3', 'old_beta', 'old'], ['a1.2.6', 'old_alpha', 'old'], ['1.21.4-pre1', 'snapshot', 'pre'], ['1.14.2 Pre-Release 1', 'snapshot', 'pre'], ['1.RV-Pre1', 'snapshot', 'pre'], ['1.21.4-rc1', 'snapshot', 'rc'], ['1.19-rc2', 'snapshot', 'rc'], ['24w14a', 'snapshot', 'snapshot'], ['Combat Test 8c', 'snapshot', 'snapshot'], ['1.21.5-snapshot-1', 'snapshot', 'snapshot']]
for (const [id, t, k] of K) assert.equal(kindOf(id, t), k, id)
const mv = mapManifest({ versions: [{ id: '1.21.4', type: 'release', releaseTime: '2024-12-03T13:00:00+00:00' }, { id: '../x', type: 'release' }, { id: 'a/b', type: 'release' }, null, { id: '24w14a', type: 'snapshot', releaseTime: '2024-04-03' }, { id: 5 }] })
assert.deepEqual(mv, [{ id: '1.21.4', kind: 'release', time: '2024-12-03' }, { id: '24w14a', kind: 'snapshot', time: '2024-04-03' }]); assert.deepEqual(mapManifest(null), [])
ok('sürüm türleri: kararlı, snapshot, ön sürüm, sürüm adayı, eski (beta/alfa); yol karakteri içeren veya bozuk girdiler elenir')
const H = 'a'.repeat(40)
assert.deepEqual(legacyAssetPlan({ virtual: true, objects: { 'sound/a.ogg': { hash: H }, 'bad': { hash: 'xyz' }, 'x': null } }), { mode: 'virtual', files: [['sound/a.ogg', H]] })
assert.equal(legacyAssetPlan({ map_to_resources: true, objects: {} }).mode, 'resources'); assert.deepEqual(legacyAssetPlan({ objects: { a: { hash: H } } }), { mode: null, files: [] }); assert.equal(legacyAssetPlan(null).mode, null)
ok('eski varlık düzeni: virtual / map_to_resources algılanır, geçersiz özetler atlanır, yeni sürümlerde plan yok')
for (const [v, m] of [['21.1.77', '1.21.1'], ['21.0.10', '1.21'], ['20.2.88', '1.20.2'], ['20.4.237-beta', '1.20.4']] as const) assert.equal(neoToMc(v), m)
for (const v of ['20.1.5', '19.0.1', 'abc', '26.1.1', '21.1']) assert.equal(neoToMc(v), null, v)
const fx = '<v>' + ['1.20.1-47.3.0', '1.20.1-47.4.0', '1.20.1-47.1.3', '1.20.2-48.0.1', '1.7.10-10.13.4.1614-1.7.10'].map(x => `<version>${x}</version>`).join('') + '</v>'
assert.deepEqual(forgeList(fx, '1.20.1'), ['47.4.0', '47.3.0', '47.1.3']); assert.deepEqual(forgeList(fx, '1.7.10'), ['10.13.4.1614-1.7.10'])
const nx = ['21.1.5', '21.1.77', '21.1.78-beta', '21.0.10', '20.4.237', 'x'].map(x => `<version>${x}</version>`).join('')
assert.deepEqual(neoList(nx, '1.21.1'), ['21.1.78-beta', '21.1.77', '21.1.5'])
ok('NeoForge sürümünden Minecraft sürümü (21.1.x → 1.21.1), Forge/NeoForge sürüm listeleri yeniden eskiye sıralı')
const io = (m: Record<string, any>) => ({ getJson: async (u: string) => { if (!(u in m)) throw new Error('404 ' + u); return m[u] }, getText: async (u: string) => { if (!(u in m)) throw new Error('404 ' + u); return m[u] } })
const G = io({ 'https://meta.fabricmc.net/v2/versions/game': [{ version: '1.21.4', stable: true }, { version: '24w14a', stable: false }, {}], 'https://meta.quiltmc.org/v3/versions/game': [{ version: '1.20.1' }],
  'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json': { promos: { '1.20.1-latest': '47.4.0', '1.20.1-recommended': '47.3.0', '1.21.4-latest': '54.0.1', '1.12.2-recommended': '14.23.5.2860', '1.7.10-latest': 'x' } },
  'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml': nx, 'https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml': fx,
  'https://meta.fabricmc.net/v2/versions/loader/1.21.4': [{ loader: { version: '0.17.0-beta.1', stable: false } }, { loader: { version: '0.16.9', stable: true } }, { loader: { version: '../x', stable: true } }], 'https://meta.quiltmc.org/v3/versions/loader/1.21.4': [{ loader: { version: '0.30.0-beta.2' } }, { loader: { version: '0.29.1' } }] })
assert.deepEqual(await supportedGames('fabric', G), ['1.21.4', '24w14a']); assert.deepEqual(await supportedGames('quilt', G), ['1.20.1']); assert.deepEqual(await supportedGames('forge', G), ['1.21.4', '1.20.1']); assert.deepEqual(await supportedGames('neoforge', G), ['1.21.1', '1.21', '1.20.4'])
ok('yükleyicinin desteklediği Minecraft sürümleri: Fabric/Quilt (meta servisi), Forge (1.13+), NeoForge (sürüm numarasından)')
assert.deepEqual(await loaderVersions('fabric', '1.21.4', G), [{ id: '0.17.0-beta.1', tag: 'beta' }, { id: '0.16.9', tag: 'kararlı' }]); assert.deepEqual(await loaderVersions('quilt', '1.21.4', G), [{ id: '0.30.0-beta.2', tag: 'beta' }, { id: '0.29.1', tag: 'kararlı' }])
assert.deepEqual(await loaderVersions('forge', '1.20.1', G), [{ id: '47.4.0', tag: 'son' }, { id: '47.3.0', tag: 'önerilen' }, { id: '47.1.3', tag: '' }]); assert.deepEqual((await loaderVersions('neoforge', '1.21.1', G)).map(x => x.tag), ['beta', 'kararlı', 'kararlı'])
await rejects(loaderVersions('fabric', '1.21;4/x', G), /Geçersiz/)
ok('yükleyici sürümleri ve etiketleri (kararlı/beta, Forge’da önerilen/son); geçersiz sürüm adı reddedilir')
const LJ = { inheritsFrom: '1.21.4', mainClass: 'net.fabricmc.loader.impl.launch.knot.KnotClient', libraries: [], arguments: { game: [], jvm: [] } }
const urls: string[] = []; const fio = { getJson: async (u: string) => { urls.push(u); if (u.endsWith('/versions/loader/1.21.4')) return [{ loader: { version: '0.17.0', stable: false } }, { loader: { version: '0.16.9', stable: true } }]; return LJ }, getText: async () => '' }
assert.equal(await pickLoader('fabric', '1.21.4', fio), '0.16.9'); assert.equal(await pickLoader('fabric', '1.21.4', fio, '0.17.0'), '0.17.0'); await rejects(pickLoader('fabric', '1.21.4', fio, '9.9.9'), /9\.9\.9 sürümü Minecraft 1\.21\.4 için bulunamadı/)
const vj = { id: '1.21.4', libraries: [], arguments: { game: [], jvm: [] } }; const am = await applyLoader('fabric', '1.21.4', vj, fio, '0.17.0'); assert.equal(am.loaderVersion, '0.17.0'); assert(urls.some(u => u.includes('/0.17.0/profile/json')))
assert.equal(pickNeo('1.21.1', nx), '21.1.77'); assert.equal(pickNeo('1.21.1', nx, '21.1.5'), '21.1.5'); assert.throws(() => pickNeo('1.21.1', nx, '21.1.999'), /bulunamadı/)
ok('açık yükleyici sürümü: Fabric/Quilt/NeoForge seçilen sürümü kullanır; olmayan sürüm anlaşılır hata verir; seçilmezse kararlı olan')
const R = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-')), log = path.join(R, 'l.log'); let ran: string[] = [], dlUrl = ''
const child = { id: '1.20.1-forge-47.3.0', inheritsFrom: '1.20.1', mainClass: 'cpw.mods.bootstraplauncher.BootstrapLauncher', libraries: [], arguments: { game: [], jvm: [] } }
const fgio = { getJson: async () => { throw new Error('önerilen sürüm sorgulanmamalı') }, getText: async (u: string) => (u.endsWith('.sha1') ? 'c'.repeat(40) : fx), download: async (u: string, d: string) => { dlUrl = u; fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, 'j') },
  run: async (a: string[]) => { ran = a; const d = path.join(R, 'versions', child.id); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, child.id + '.json'), JSON.stringify(child)); return 0 }, step: () => {} }
const r = await installLoader('forge', '1.20.1', R, { id: '1.20.1', libraries: [], arguments: { game: [], jvm: [] } }, fgio, log, '47.3.0')
assert.match(dlUrl, /forge-1\.20\.1-47\.3\.0-installer\.jar$/); assert.equal(r.mainClass, child.mainClass); assert(ran.includes('--installClient'))
await rejects(installLoader('forge', '1.20.1', fs.mkdtempSync(path.join(os.tmpdir(), 'lv-')), { libraries: [] }, fgio, log, '47.99.0'), /47\.99\.0 sürümü Minecraft 1\.20\.1 için bulunamadı/)
await rejects(installLoader('forge', '1.12.2', fs.mkdtempSync(path.join(os.tmpdir(), 'lv-')), { libraries: [] }, fgio, log, '14.23.5.2860'), /desteklenmiyor/)
ok('Forge’da açık sürüm: sürüm listesinden doğrulanır, seçilen sürümün kurulum programı indirilir; olmayan sürüm ve 1.13 öncesi reddedilir')
