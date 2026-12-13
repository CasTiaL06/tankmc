import assert from 'assert'
import { bodyOps, headOps } from '@RU/src/lib/skin.ts'
let n = 0; const ok = (m: string) => console.log(`OK ${++n}: ${m}`)
const inSkin = (o: any, h: number) => o.sx >= 0 && o.sy >= 0 && o.sx + o.sw <= 64 && o.sy + o.sh <= h
const inCanvas = (o: any) => o.dx >= 0 && o.dy >= 0 && o.dx + o.sw <= 16 && o.dy + o.sh <= 32
for (const [h, slim] of [[64, false], [64, true], [32, false]] as const) for (const o of bodyOps(h, slim)) { assert(inSkin(o, h), `kaynak dışı ${JSON.stringify(o)} h=${h}`); assert(inCanvas(o), `tuval dışı ${JSON.stringify(o)}`) }
ok('tüm kaynak dikdörtgenler skin dosyasının içinde, tüm hedefler 16x32 tuvalin içinde (klasik, ince kollu, eski 64x32)')
const c = bodyOps(64, false), s = bodyOps(64, true), old = bodyOps(32, false)
assert.equal(c.length, 12); assert.equal(old.length, 7); assert(old.filter(o => o.flip).length === 2 && c.every(o => !o.flip))
assert.deepEqual(c.find(o => o.sx === 44 && o.sy === 20), { sx: 44, sy: 20, sw: 4, sh: 12, dx: 0, dy: 8, flip: false }); assert.deepEqual(s.find(o => o.sx === 44 && o.sy === 20), { sx: 44, sy: 20, sw: 3, sh: 12, dx: 1, dy: 8, flip: false })
assert.deepEqual(c.find(o => o.sx === 36 && o.sy === 52), { sx: 36, sy: 52, sw: 4, sh: 12, dx: 12, dy: 8, flip: false }); assert.deepEqual(s.find(o => o.sx === 36 && o.sy === 52)!.sw, 3)
assert.deepEqual(old.find(o => o.flip && o.dx === 12), { sx: 44, sy: 20, sw: 4, sh: 12, dx: 12, dy: 8, flip: true }); assert.deepEqual(old.find(o => o.flip && o.dx === 8), { sx: 4, sy: 20, sw: 4, sh: 12, dx: 8, dy: 20, flip: true })
ok('vücut düzeni: baş/gövde/kol/bacak kaynakları (44,20 sağ kol; 36,52 sol kol), ince kolda 3 genişlik, eski skinde sol uzuvlar aynalı ve katmansız')
assert.deepEqual(headOps().map(o => [o.sx, o.sy]), [[8, 8], [40, 8]])
ok('kafa: yüz (8,8) ve şapka katmanı (40,8)')
