// Sunucunun bildirdiği sürüm metni (proxy aralıkları dahil) ve seçili Minecraft sürümüyle uyumluluk.
export type SrvCompat = 'yes' | 'no' | 'unknown'
export interface SrvVer { kind: 'range' | 'exact' | 'unknown'; min?: number[]; max?: number[]; exact?: number[] }
const clean = (s: string) => s.replace(/§./g, '').replace(/\s+/g, ' ').trim()
const isMc = (n: number[]) => n.length >= 2 && (n[0] === 1 || (n[0] >= 24 && n[0] <= 60)) // 1.x ve yıl tabanlı (26.x) Minecraft sürümleri; "3.3.0" gibi proxy sürümleri değil
const toNums = (s: string, hi: boolean): number[] => s.split('.').map(p => (/^[x*]$/i.test(p) ? (hi ? Infinity : 0) : parseInt(p, 10)))
export const cmp = (a: number[], b: number[]) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] ?? 0, y = b[i] ?? 0; if (x !== y) return x < y ? -1 : 1 } return 0 }
const V = String.raw`\d+(?:\.(?:\d+|x|\*))+`
export function parseServerVersion(raw: string | undefined): SrvVer {
  if (!raw) return { kind: 'unknown' }
  const s = clean(raw), r = new RegExp(`(${V})\\s*(?:-|–|—|~|\\s+to\\s+)\\s*(${V})`, 'i').exec(s)
  if (r) { const min = toNums(r[1], false), max = toNums(r[2], true); if (isMc(min) && isMc(max)) return cmp(min, max) <= 0 ? { kind: 'range', min, max } : { kind: 'unknown' } } // ters/çelişkili aralık: belirsiz
  for (const m of s.matchAll(new RegExp(`(?<![\\w.])(${V})(?![\\w.]*\\d)`, 'gi'))) { const n = toNums(m[1], false); if (isMc(n) && !n.some(x => !Number.isFinite(x))) return { kind: 'exact', exact: n } }
  return { kind: 'unknown' }
}
// Kesin uyumlu / kesin uyumsuz / doğrulanamadı. "Aralık içinde" bir bağlantı garantisi değildir (eklentiler, ViaVersion vb.).
export function compatWith(target: string, v: SrvVer): SrvCompat {
  const t = /^\d+(\.\d+)+$/.test(target) ? toNums(target, false) : null
  if (!t || !isMc(t)) return 'unknown'
  if (v.kind === 'range') return cmp(t, v.min!) >= 0 && cmp(t, v.max!) <= 0 ? 'yes' : 'no'
  if (v.kind === 'exact') return cmp(t, v.exact!) === 0 ? 'yes' : 'unknown' // tek sürüm bildiren sunucular çapraz sürüm eklentisi kullanıyor olabilir
  return 'unknown'
}
