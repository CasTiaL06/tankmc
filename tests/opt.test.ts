import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import { patchOptions, applyOptions } from '@E/gameopts.ts'
import { sanitize } from '@E/settings.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const orig = 'version:3465\nautoJump:false\nrenderDistance:8\nresourcePacks:["vanilla","file/x.zip"]\nlang:tr_tr\n'
const p = patchOptions(orig, { renderDistance: '32' })
assert.equal(p, 'version:3465\nautoJump:false\nrenderDistance:32\nresourcePacks:["vanilla","file/x.zip"]\nlang:tr_tr\n')
assert.equal(patchOptions(p, { renderDistance: '32' }), p); assert.equal(patchOptions('a:1\r\nrenderDistance:4\r\nb:2\r\n', { renderDistance: '16' }), 'a:1\nrenderDistance:16\nb:2\n')
assert.equal(patchOptions('', { renderDistance: '12' }), 'renderDistance:12\n'); assert.equal(patchOptions('x:1', { renderDistance: '12' }), 'x:1\nrenderDistance:12\n')
assert.equal(patchOptions('renderDistancex:5\nrenderDistance:8', { renderDistance: '9' }), 'renderDistancex:5\nrenderDistance:9\n')
for (const bad of [{ renderDistance: '5\nhack:1' }, { 'a:b': '1' }, { renderDistance: '' }, { '': '1' }]) assert.throws(() => patchOptions(orig, bad as any), /Geçersiz/)
ok('options.txt yaması: yalnızca hedef satır değişir, diğer satırlar (köşeli parantezli kaynak paketleri dahil) korunur; tekrar çalıştırmada aynı; CRLF, boş/eksik dosya, benzer adlı anahtar; satır sonu enjeksiyonu reddedilir')
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'op-')); applyOptions(d, { renderDistance: '20' }); assert.equal(fs.readFileSync(path.join(d, 'options.txt'), 'utf8'), 'renderDistance:20\n')
fs.writeFileSync(path.join(d, 'options.txt'), orig); applyOptions(d, { renderDistance: '24' }); assert.match(fs.readFileSync(path.join(d, 'options.txt'), 'utf8'), /renderDistance:24\nresourcePacks/); assert(!fs.existsSync(path.join(d, 'options.txt.tmp')))
ok('dosya yazımı: yoksa oluşturur, varsa yerinde günceller, geçici dosya kalmaz')
assert.equal(sanitize({}).renderDistance, 0); assert.equal(sanitize({ renderDistance: 0 }).renderDistance, 0); assert.equal(sanitize({ renderDistance: 1 }).renderDistance, 2); assert.equal(sanitize({ renderDistance: 12.4 }).renderDistance, 12)
assert.equal(sanitize({ renderDistance: 200 }).renderDistance, 32); assert.equal(sanitize({ renderDistance: NaN }).renderDistance, 0); assert.equal(sanitize({ renderDistance: '16' }).renderDistance, 0); assert.equal(sanitize({ renderDistance: -5 }).renderDistance, 0)
ok('görüş mesafesi ayarı: 0 = oyunun kendi ayarı; 2–32 aralığına sıkıştırılır (200 → 32); geçersiz tür 0')
