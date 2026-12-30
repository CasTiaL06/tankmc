import fs from 'fs'
import path from 'path'

// Ana sayfadaki "Öne çıkanlar" verisinin kalıcı kopyası: yeniden başlatmada anında gösterilir, arka planda yenilenir.
export interface FHit { id: string; slug: string; title: string; desc: string; icon: string | null; author: string; downloads: number; follows: number; cats: string[]; loaders: string[]; cover: string | null; updated: string; type: string }
export const MAX_AGE = 14 * 86400_000, REFRESH = 30 * 60_000
const img = (u: unknown) => (typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/') && u.length < 600 ? u : null)
const str = (v: unknown, n: number) => String(v ?? '').slice(0, n)
export function clean(h: any): FHit | null {
  if (!h || typeof h !== 'object' || !/^[\w-]{4,16}$/.test(String(h.id ?? '')) || !h.title) return null
  const arr = (a: unknown) => (Array.isArray(a) ? a.map(x => str(x, 24)).filter(x => /^[a-z0-9_-]+$/.test(x)).slice(0, 4) : [])
  return { id: str(h.id, 16), slug: str(h.slug, 80), title: str(h.title, 80), desc: str(h.desc, 300), icon: img(h.icon), author: str(h.author, 40), downloads: Math.max(0, Number(h.downloads) || 0), follows: Math.max(0, Number(h.follows) || 0), cats: arr(h.cats), loaders: arr(h.loaders), cover: img(h.cover), updated: str(h.updated, 10), type: str(h.type, 16) }
}
const file = (dir: string) => path.join(dir, 'featured.json')
export function load(dir: string, now = Date.now()): { at: number; hits: FHit[] } | null {
  try { const v = JSON.parse(fs.readFileSync(file(dir), 'utf8')); if (!v || !Number.isFinite(v.at) || now - v.at > MAX_AGE || !Array.isArray(v.hits)) return null; const hits = v.hits.map(clean).filter((x: FHit | null): x is FHit => !!x).slice(0, 4); return hits.length ? { at: v.at, hits } : null } catch { return null }
}
export function save(dir: string, hits: unknown[], now = Date.now()): FHit[] {
  const c = hits.map(clean).filter((x): x is FHit => !!x).slice(0, 4)
  if (c.length) { try { const f = file(dir), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ at: now, hits: c })); fs.renameSync(tmp, f) } catch { /* yazılamadı */ } }
  return c
}
export const needsRefresh = (at: number | null, now = Date.now()) => at === null || now - at > REFRESH
