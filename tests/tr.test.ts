import assert from 'assert'; import fs from 'fs'; import os from 'os'; import path from 'path'
import { createTranslator } from '@E/translate.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tr-')); let now = Date.UTC(2026, 0, 1, 12), calls: string[] = [], mode: 'ok' | 'quota' | 'fail' | 'slow' = 'ok', active = 0, maxActive = 0
const call = async (t: string) => { calls.push(t); active++; maxActive = Math.max(maxActive, active); try { if (mode === 'slow') await sleep(150); else await sleep(5); if (mode === 'quota') return { quota: true }; if (mode === 'fail') throw new Error('ağ'); return { text: 'TR:' + t } } finally { active-- } }
let t = createTranslator(dir, call, () => now)
let m = await t.many(['Hello world', 'Hello world', 'Another text']); assert.equal(m.get('Hello world'), 'TR:Hello world'); assert.equal(calls.filter(c => c === 'Hello world').length, 1); assert.equal(m.size, 2)
await t.many(['Hello world']); assert.equal(calls.length, 2)
ok('çeviri önbelleği: aynı metin tek çağrı (eşzamanlı yinelenenler dahil), ikinci istekte ağ yok')
calls = []; m = await t.many(['ab', '1234 !!', 'x'.repeat(451), '', 'Yeterince uzun metin']); assert.deepEqual([...m.keys()], ['Yeterince uzun metin']); assert.equal(calls.length, 1)
ok('atlanan metinler: 3 harften kısa, harf içermeyen, 450 karakterden uzun, boş')
calls = []; maxActive = 0; await t.many(Array.from({ length: 12 }, (_, i) => `Metin numarası ${i}`)); assert(maxActive <= 4 && maxActive >= 2, 'eşzamanlılık ' + maxActive)
ok(`eşzamanlı çağrı sınırı (en fazla ${maxActive})`)
await sleep(500); const t2 = createTranslator(dir, async () => { throw new Error('önbellekten gelmeliydi') }, () => now); m = await t2.many(['Hello world', 'Metin numarası 3']); assert.equal(m.size, 2)
ok('önbellek diske yazılır ve yeniden başlatınca kullanılır')
mode = 'quota'; calls = []; m = await t.many(['Yeni bir cümle']); assert.equal(m.size, 0); assert(t.status().blocked); const c0 = calls.length; await t.many(['Başka bir cümle']); assert.equal(calls.length, c0)
now += 7 * 3600e3; mode = 'ok'; m = await t.many(['Başka bir cümle']); assert.equal(m.get('Başka bir cümle'), 'TR:Başka bir cümle')
ok('servis sınırı bildirirse 6 saat çağrı yapılmaz, süre dolunca devam eder')
const t3 = createTranslator(fs.mkdtempSync(path.join(os.tmpdir(), 'tr-')), call, () => now); mode = 'ok'; let total = 0, i = 0
while (total < 4460) { const s = 'Uzun bir deneme cümlesi numara ' + i++ + ' '.repeat(0); await t3.many([s]); total += s.length }
calls = []; await t3.many(['Bu cümle günlük sınırı aşar mı diye bakılıyor, kesinlikle aşıyor']); assert.equal(calls.length, 0); now += 24 * 3600e3; await t3.many(['Bu cümle günlük sınırı aşar mı diye bakılıyor, kesinlikle aşıyor']); assert.equal(calls.length, 1)
ok('günlük karakter sınırı (4500) aşılınca çağrı yapılmaz, ertesi gün sıfırlanır')
mode = 'fail'; assert.equal((await t.many(['Hata veren metin burada'])).size, 0); mode = 'slow'; calls = []
const t0 = Date.now(); m = await t.many(['Yavaş çeviri bekleyen metin'], 30); assert(Date.now() - t0 < 120); assert.equal(m.size, 0); await sleep(250); m = await t.many(['Yavaş çeviri bekleyen metin'], 30); assert.equal(m.get('Yavaş çeviri bekleyen metin'), 'TR:Yavaş çeviri bekleyen metin'); assert.equal(calls.length, 1)
ok('ağ hatası özgün metni bırakır; yavaş çeviri beklenmez, arka planda bitip sonraki istekte hazır olur')
