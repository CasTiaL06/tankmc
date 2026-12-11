import fs from 'fs'
import path from 'path'

// Açılış süreleri (yalnızca bu bilgisayarda, son 20 açılış) — gerçek ölçüm kullanıcının makinesinde yapılır.
export interface Boot { at: number; ready: number; interactive: number; cold: boolean }
const file = (dir: string) => path.join(dir, 'boot-times.json')
export function loadBoots(dir: string): Boot[] {
  try { const v = JSON.parse(fs.readFileSync(file(dir), 'utf8')); return Array.isArray(v) ? v.filter((b): b is Boot => b && Number.isFinite(b.at) && Number.isFinite(b.ready) && Number.isFinite(b.interactive)).slice(-20) : [] } catch { return [] }
}
// Önceki açılıştan 30 dakikadan fazla sonra = büyük olasılıkla "soğuk" (disk önbelleği boş); aksi halde "sıcak" (tahmini ayrım)
export function addBoot(dir: string, ready: number, interactive: number, now = Date.now()): Boot[] {
  const list = loadBoots(dir), prev = list[list.length - 1], b: Boot = { at: now, ready: Math.round(ready), interactive: Math.round(interactive), cold: !prev || now - prev.at > 30 * 60_000 }
  const out = [...list, b].slice(-20); try { fs.writeFileSync(file(dir), JSON.stringify(out)) } catch { /* yazılamadı */ } return out
}
export function summarize(list: Boot[]) {
  const s = (xs: number[]) => xs.length ? { n: xs.length, min: Math.min(...xs), avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), max: Math.max(...xs) } : null
  return { cold: s(list.filter(b => b.cold).map(b => b.interactive)), warm: s(list.filter(b => !b.cold).map(b => b.interactive)) }
}
