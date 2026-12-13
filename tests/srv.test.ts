import net from 'net'; import fs from 'fs'; import os from 'os'; import path from 'path'; import assert from 'assert'
import { ping, pkt, varint, readVarInt, motdText } from '@E/mcping.ts'
import { parseAddress, sanitizeList, load, save } from '@E/serverlist.ts'
import { joinArgs } from '@E/launchargs.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)

// --- VarInt
for (const v of [0, 1, 127, 128, 255, 25565, 2097151, -1]) { const b = varint(v); assert.equal(readVarInt(b, 0)!.value, v | 0, 'varint ' + v) }
assert.equal(readVarInt(Buffer.from([0x80]), 0), null)
ok('VarInt kodlama/çözme (0, 127, 128, 25565, -1 ...) ve yarım veri')
// --- adres
assert.deepEqual(parseAddress('Play.Example.com'), { host: 'play.example.com', port: null })
assert.deepEqual(parseAddress(' 1.2.3.4:25566 '), { host: '1.2.3.4', port: 25566 })
for (const bad of ['', 'a b', 'host:0', 'host:70000', 'ho..st', '-a.com', 'a.com:', 'http://a.com', 'a.com/x', '[::1]:25565', 'a.com;rm']) assert.equal(parseAddress(bad), null, bad)
ok('adres ayrıştırma: geçerli biçimler kabul, 11 geçersiz biçim reddedildi')
// --- liste
const l = sanitizeList([{ name: ' A ', address: 'A.com:25565', desc: 'x', fav: true }, { name: '', address: 'b.com' }, { name: 'C', address: 'bad addr' }, { id: 'same', name: 'D', address: 'd.com' }, { id: 'same', name: 'E', address: 'e.com' }, 'x', null])
assert.equal(l.length, 3); assert.equal(l[0].address, 'a.com:25565'); assert.equal(l[0].name, 'A'); assert.notEqual(l[1].id, l[2].id); assert.equal(sanitizeList('x').length, 0)
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'sv-')); assert.deepEqual(load(d), []); save(d, l); assert.deepEqual(load(d), l)
fs.writeFileSync(path.join(d, 'servers.json'), '{bozuk'); assert.deepEqual(load(d), [])
ok('liste doğrulama (geçersiz/boş elenir, yinelenen id yenilenir), kaydet/yükle, bozuk dosya')
// --- joinArgs
assert.deepEqual(joinArgs({ arguments: { game: [{ rules: [], value: ['--quickPlayMultiplayer', '${quickPlayMultiplayer}'] }], jvm: [] } } as any, 'a.com', 25566), ['--quickPlayMultiplayer', 'a.com:25566'])
assert.deepEqual(joinArgs({ minecraftArguments: 'x' } as any, 'a.com', null), ['--server', 'a.com'])
assert.deepEqual(joinArgs({ arguments: { game: ['--x'], jvm: [] } } as any, 'a.com', 25566), ['--server', 'a.com', '--port', '25566'])
ok('katılma argümanları: quick play / klasik --server / --port')
// --- motd
assert.equal(motdText({ text: '§aHello ', extra: [{ text: 'World' }, 'x'] }), 'Hello Worldx'); assert.equal(motdText('§6Hi'), 'Hi'); assert.equal(motdText(null), '')
ok('MOTD metni (renk kodları, extra dizisi)')

// --- gerçek TCP: sahte Minecraft sunucusu
const fav = 'data:image/png;base64,iVBORw0KGgo='
const mk = (json: unknown, split = false) => net.createServer(s => {
  let got = Buffer.alloc(0); let hs: Buffer | null = null
  s.on('data', d => { got = Buffer.concat([got, d]); if (!hs && got.length > 4) { hs = got; const body = Buffer.from(JSON.stringify(json)); const sl = varint(body.length); const resp = pkt(0, Buffer.concat([sl, body])); if (split) { s.write(resp.subarray(0, 5)); setTimeout(() => s.write(resp.subarray(5)), 40) } else s.write(resp) } })
})
const listen = (srv: net.Server) => new Promise<number>(r => srv.listen(0, '127.0.0.1', () => r((srv.address() as net.AddressInfo).port)))
const srvA = mk({ version: { name: 'Paper 1.21.4', protocol: 769 }, players: { max: 100, online: 12 }, description: { text: 'Merhaba ', extra: [{ text: 'dünya' }] }, favicon: fav }); const pa = await listen(srvA)
let r = await ping('127.0.0.1', pa)
assert.equal(r.online, true); assert.equal(r.players, 12); assert.equal(r.max, 100); assert.equal(r.version, 'Paper 1.21.4'); assert.equal(r.motd, 'Merhaba dünya'); assert.equal(r.favicon, fav); assert(typeof r.latency === 'number')
ok('gerçek TCP: oyuncu 12/100, sürüm, MOTD, favicon okundu')
const srvB = mk({ version: { name: 'X' }, players: { max: 'çok', online: 'az' }, description: 'a', favicon: 'javascript:alert(1)' }, true); const pb = await listen(srvB)
r = await ping('127.0.0.1', pb)
assert.equal(r.online, true); assert.equal(r.players, undefined); assert.equal(r.max, undefined); assert.equal(r.favicon, undefined)
ok('parçalı yanıt birleştirildi; sayı olmayan oyuncu değeri ve zararlı favicon reddedildi')
srvA.close(); srvB.close()
r = await ping('127.0.0.1', pa, 1500); assert.equal(r.online, false); assert(r.error)
ok(`kapalı port: çevrimdışı, neden: "${r.error}"`)
const dead = net.createServer(() => {}); const pd = await listen(dead); const t0 = Date.now(); r = await ping('127.0.0.1', pd, 700)
assert.equal(r.online, false); assert.equal(r.error, 'Zaman aşımı'); assert(Date.now() - t0 < 2000); dead.close()
ok('yanıt vermeyen sunucu: zaman aşımı ile çevrimdışı')
const junk = net.createServer(s => s.on('data', () => { s.write(Buffer.from([5, 9, 9, 9, 9, 9])); })); const pj = await listen(junk); r = await ping('127.0.0.1', pj, 1500)
assert.equal(r.online, false); junk.close()
ok(`bozuk yanıt: çevrimdışı ("${r.error}")`)
