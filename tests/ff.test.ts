import http from 'http'; import fs from 'fs'; import os from 'os'; import path from 'path'; import crypto from 'crypto'; import assert from 'assert'
import { downloadFile, sha1Buf } from '@E/fetchfile.ts'
import { fetchBuffer } from '@E/fetchbytes.ts'
import { Downloads } from '@E/downloads.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const DATA = Buffer.alloc(6000, 7), HASH = sha1Buf(DATA); const hits: Record<string, number> = {}
const srv = http.createServer((q, r) => {
  const u = q.url ?? '/'; hits[u] = (hits[u] ?? 0) + 1
  if (u === '/ok') { r.writeHead(200); r.end(DATA) }
  else if (u === '/flaky') { if (hits[u] === 1) { r.writeHead(503); r.end() } else { r.writeHead(200); r.end(DATA) } }
  else if (u === '/partial') { if (hits[u] === 1) { r.writeHead(200, { 'content-length': String(DATA.length) }); r.write(DATA.subarray(0, 2500)); setTimeout(() => r.destroy(), 20) } else { r.writeHead(200); r.end(DATA) } }
  else if (u === '/bad') { r.writeHead(200); r.end(Buffer.alloc(6000, 9)) }
  else if (u === '/slow') { r.writeHead(200); r.write(Buffer.alloc(100)); setTimeout(() => r.end(), 3000) }
  else if (u === '/big') { r.writeHead(200, { 'content-length': '999999' }); r.end(Buffer.alloc(999999)) }
  else { r.writeHead(404); r.end() }
})
await new Promise<void>(r => srv.listen(0, '127.0.0.1', () => r())); const B = `http://127.0.0.1:${(srv.address() as any).port}`
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-')); const o = { retries: 3, delayMs: 5 }
let sum = 0; let r = await downloadFile(B + '/ok', path.join(d, 'a/b.bin'), { hash: HASH, size: 6000, onBytes: k => { sum += k }, ...o })
assert.deepEqual(r, { cached: false, bytes: 6000 }); assert.equal(sum, 6000); assert.deepEqual(fs.readFileSync(path.join(d, 'a/b.bin')), DATA); assert(!fs.existsSync(path.join(d, 'a/b.bin.part')))
ok('indirme: dosya yazılır, ilerleme bayt toplamı doğru, geçici .part dosyası kalmaz')
r = await downloadFile(B + '/ok', path.join(d, 'a/b.bin'), { hash: HASH, size: 6000, ...o }); assert.deepEqual(r, { cached: true, bytes: 6000 }); assert.equal(hits['/ok'], 1)
r = await downloadFile(B + '/ok', path.join(d, 'a/b.bin'), { hash: HASH, ...o }); assert.equal(r.cached, true); assert.equal(hits['/ok'], 1)
fs.writeFileSync(path.join(d, 'a/b.bin'), 'bozuk'); r = await downloadFile(B + '/ok', path.join(d, 'a/b.bin'), { hash: HASH, ...o }); assert.equal(r.cached, false); assert.equal(hits['/ok'], 2)
fs.writeFileSync(path.join(d, 'a/b.bin'), 'kısa'); r = await downloadFile(B + '/ok', path.join(d, 'a/b.bin'), { hash: HASH, size: 6000, ...o }); assert.equal(r.cached, false); assert.deepEqual(fs.readFileSync(path.join(d, 'a/b.bin')), DATA)
ok('mevcut dosya: boyut biliniyorsa yalnızca boyutla (ağ yok), bilinmiyorsa eşzamansız SHA1 ile doğrulanır; bozuk/eksik dosya yeniden indirilir')
sum = 0; await downloadFile(B + '/flaky', path.join(d, 'f.bin'), { hash: HASH, onBytes: k => { sum += k }, ...o }); assert.equal(hits['/flaky'], 2); assert.equal(sum, 6000)
sum = 0; await downloadFile(B + '/partial', path.join(d, 'p.bin'), { hash: HASH, onBytes: k => { sum += k }, ...o }); assert.equal(hits['/partial'], 2); assert.equal(sum, 6000, 'yarım kalan bayt geri alınmalı: ' + sum); assert.deepEqual(fs.readFileSync(path.join(d, 'p.bin')), DATA)
ok('geçici hatalar: 503 ve yarıda kopan bağlantı yeniden denenir; ilerleme yarım kalan bayt geri alınarak doğru kalır')
await assert.rejects(downloadFile(B + '/missing', path.join(d, 'm.bin'), o), /m\.bin indirilemedi: HTTP 404/); assert.equal(hits['/missing'], 1)
await assert.rejects(downloadFile(B + '/bad', path.join(d, 'x.bin'), { hash: HASH, ...o }), /x\.bin indirilemedi: SHA1/); assert.equal(hits['/bad'], 3); assert(!fs.existsSync(path.join(d, 'x.bin')))
await assert.rejects(fetchBuffer(B + '/big', { max: 1000, ...o, label: 'büyük' }), /büyük indirilemedi: Dosya çok büyük/); assert.equal(hits['/big'], 1)
ok('kalıcı hatalar: 404 ve aşırı büyük dosya denenmez (tek istek); bozuk içerik 3 denemeden sonra dosya adıyla bildirilir, hedefe yazılmaz')
const ac = new AbortController(); const t0 = Date.now(); const p = downloadFile(B + '/slow', path.join(d, 's.bin'), { signal: ac.signal, ...o }); setTimeout(() => ac.abort(), 100)
await assert.rejects(p); assert(Date.now() - t0 < 1500); assert.equal(hits['/slow'], 1)
ok('iptal: indirme hemen kesilir ve yeniden denenmez')
let now = 1000; const dl = new Downloads(undefined, () => {}, () => now); const t = dl.start('mod', 'x'); t.expect(1000, 1); t.bytes(400); t.bytes(-250); assert.equal(dl.list()[0].done, 150); t.bytes(-9999); assert.equal(dl.list()[0].done, 0)
ok('indirme merkezi: negatif bayt (yeniden deneme geri alımı) ilerlemeyi düşürür, sıfırın altına inmez')
srv.close()
