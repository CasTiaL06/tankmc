import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import { offlineUuid, sanitize, add, remove, select, load, save, NAME } from '@E/accounts.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
assert.equal(offlineUuid('Notch'), 'b50ad385829d3141a2167e7d7539ba7f'); assert.match(offlineUuid('Steve'), /^[0-9a-f]{12}3[0-9a-f]{3}[89ab][0-9a-f]{15}$/); assert.notEqual(offlineUuid('A_b'), offlineUuid('a_b'))
ok('çevrimdışı UUID: Java nameUUIDFromBytes ile aynı algoritma (Notch → bilinen değer), sürüm 3 ve varyant bitleri, büyük/küçük harf ayrı')
for (const b of ['ab', 'a'.repeat(17), 'ali veli', 'ali-veli', 'ğüşi', '', 'x\ny']) assert(!NAME.test(b), b); for (const g of ['abc', 'Ali_99', 'a'.repeat(16)]) assert(NAME.test(g))
let a = add({ offline: [], active: 'ms' }, 'Ali_99'); a = add(a, 'Veli'); assert.equal(a.offline.length, 2); assert.throws(() => add(a, 'ali_99'), /zaten var/); assert.throws(() => add(a, 'x'), /3–16/)
for (const x of ['Cem', 'Dil', 'Efe']) a = add(a, x); assert.throws(() => add(a, 'Fatma'), /En fazla 5/)
const id = a.offline[1].id; a = select(a, id); assert.equal(a.active, id); assert.throws(() => select(a, 'yok'), /bulunamadı/); a = remove(a, id); assert.equal(a.active, 'ms'); assert.equal(a.offline.length, 4); assert.equal(select(a, 'ms').active, 'ms')
ok('hesap ekleme (ad kuralı, yineleme büyük/küçük harf duyarsız, en fazla 5), seçme, silme (etkin silinirse Microsoft’a döner)')
const s = sanitize({ offline: [{ id: 'a1', name: 'Ali', uuid: 'SAHTE' }, { name: 'ali' }, { name: 'x' }, null, { name: 'Veli', id: '../x' }], active: 'a1' })
assert.equal(s.offline.length, 2); assert.equal(s.offline[0].uuid, offlineUuid('Ali')); assert.notEqual(s.offline[1].id, '../x'); assert.equal(s.active, 'a1'); assert.equal(sanitize({ offline: [], active: 'yok' }).active, 'ms'); assert.deepEqual(sanitize('x'), { offline: [], active: 'ms' })
const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ac-')); assert.deepEqual(load(d), { offline: [], active: 'ms' }); save(d, s); assert.deepEqual(load(d), s); fs.writeFileSync(path.join(d, 'accounts.json'), '{bozuk'); assert.deepEqual(load(d), { offline: [], active: 'ms' })
ok('dosyadan okuma doğrulanır: sahte UUID yeniden hesaplanır, geçersiz/yinelenen girdiler ve kötü kimlikler atılır, bozuk dosya varsayılana döner')
