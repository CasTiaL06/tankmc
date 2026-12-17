import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

// Uzak görseller (öne çıkan modlar) için sınırlı, güvenli disk önbelleği. Yalnızca Modrinth CDN, yalnızca gerçek görsel dosyaları (içerik imzası doğrulanır).
export const IMG_HOSTS = ['cdn.modrinth.com', 'cdn-raw.modrinth.com']
export const MAX_IMG = 1_500_000, MAX_FILES = 150, MAX_TOTAL = 40 * 1024 * 1024, TTL = 7 * 86400_000, HARD_TTL = 30 * 86400_000
export type Fetcher = (url: string) => Promise<{ status: number; buf: Buffer }>
const dirOf = (base: string) => path.join(base, 'img-cache')
export const keyOf = (url: string) => crypto.createHash('sha1').update(url).digest('hex').slice(0, 32)
export function allowed(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 1000) return null
  try { const u = new URL(url); return u.protocol === 'https:' && !u.username && !u.password && IMG_HOSTS.includes(u.hostname) ? u.href : null } catch { return null }
}
export function sniff(b: Buffer): 'png' | 'jpeg' | 'gif' | 'webp' | null {
  if (b.length < 16) return null
  if (b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.toString('latin1', 0, 4) === 'GIF8') return 'gif'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}
const file = (base: string, url: string) => path.join(dirOf(base), keyOf(url) + '.img')
const toUrl = (b: Buffer) => `data:image/${sniff(b)};base64,${b.toString('base64')}`
export function readCached(base: string, url: string, now = Date.now()): { data: string; fresh: boolean } | null {
  try { const f = file(base, url), st = fs.statSync(f); if (st.size > MAX_IMG || now - st.mtimeMs > HARD_TTL) return null; const b = fs.readFileSync(f); return sniff(b) ? { data: toUrl(b), fresh: now - st.mtimeMs < TTL } : null } catch { return null }
}
const inflight = new Map<string, Promise<string | null>>()
// Önbellekte taze varsa onu; yoksa/bayatsa indirir (eşzamanlı aynı istekler birleşir); indirme başarısızsa bayat kopya korunur
export function get(base: string, raw: unknown, fetcher: Fetcher, now = Date.now()): Promise<string | null> {
  const url = allowed(raw); if (!url) return Promise.resolve(null)
  const c = readCached(base, url, now); if (c?.fresh) return Promise.resolve(c.data)
  const dup = inflight.get(url); if (dup) return dup
  const p = (async () => {
    try {
      const r = await fetcher(url)
      if (r.status !== 200 || r.buf.length > MAX_IMG || !sniff(r.buf)) return c?.data ?? null // bozuk/devasa/görsel olmayan yanıt önbelleği bozmaz
      fs.mkdirSync(dirOf(base), { recursive: true }); const f = file(base, url), tmp = f + '.tmp'; fs.writeFileSync(tmp, r.buf); fs.renameSync(tmp, f); prune(base, now)
      return toUrl(r.buf)
    } catch { return c?.data ?? null } finally { inflight.delete(url) }
  })()
  inflight.set(url, p); return p
}
// Önbellekte olanlar anında (ağ yok); fetchMissing ise eksikler/bayatlar sınırlı eşzamanlılıkla indirilir
export async function getMany(base: string, urls: unknown[], fetcher: Fetcher, fetchMissing: boolean, now = Date.now()): Promise<Record<string, string>> {
  const list = [...new Set(urls.map(allowed).filter((u): u is string => !!u))].slice(0, 12), out: Record<string, string> = {}
  if (!fetchMissing) { for (const u of list) { const c = readCached(base, u, now); if (c) out[u] = c.data } return out }
  let i = 0
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < list.length) { const u = list[i++], d = await get(base, u, fetcher, now); if (d) out[u] = d } }))
  return out
}
// En eski dosyalar önce silinir: en çok MAX_FILES dosya, MAX_TOTAL bayt ve HARD_TTL yaşı
export function prune(base: string, now = Date.now(), maxFiles = MAX_FILES, maxTotal = MAX_TOTAL) {
  try {
    const d = dirOf(base), list = fs.readdirSync(d).filter(n => /^[0-9a-f]{32}\.img$/.test(n)).map(n => { const s = fs.statSync(path.join(d, n)); return { n, t: s.mtimeMs, s: s.size } }).sort((a, b) => b.t - a.t)
    let total = 0, count = 0
    for (const e of list) { total += e.s; count++; if (count > maxFiles || total > maxTotal || now - e.t > HARD_TTL) fs.rmSync(path.join(d, e.n), { force: true }) }
    for (const n of fs.readdirSync(d)) if (n.endsWith('.tmp')) fs.rmSync(path.join(d, n), { force: true })
  } catch { /* yok say */ }
}
