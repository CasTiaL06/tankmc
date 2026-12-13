import crypto from 'crypto'
import fs from 'fs'
import path from 'path'

// Sunucu ikonları: doğrulanmış PNG'ler yerel diske önbelleklenir (yeniden başlatmada korunur); sayı ve toplam boyut sınırlıdır.
export const MAX_ICON = 48 * 1024, MAX_FILES = 100, MAX_TOTAL = 3 * 1024 * 1024
export const iconKey = (host: string, port: number | null) => crypto.createHash('sha1').update(`${host.toLowerCase()}:${port ?? 25565}`).digest('hex').slice(0, 24)
const KEY = /^[0-9a-f]{24}$/
const dirOf = (base: string) => path.join(base, 'server-icons')
const isPng = (b: Buffer) => b.length >= 33 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a && b.toString('latin1', 12, 16) === 'IHDR'
// Sunucunun gönderdiği favicon: yalnızca küçük, kare, gerçek PNG; bozuk/devasa veri reddedilir
export function parseFavicon(url: unknown): Buffer | null {
  if (typeof url !== 'string' || !url.startsWith('data:image/png;base64,') || url.length > MAX_ICON * 1.4 + 30) return null
  const b64 = url.slice(22); if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null
  const buf = Buffer.from(b64, 'base64'); if (buf.length > MAX_ICON || !isPng(buf)) return null
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20); return w >= 8 && w <= 256 && w === h ? buf : null
}
export function saveIcon(base: string, key: string, url: unknown): boolean {
  if (!KEY.test(key)) return false
  const buf = parseFavicon(url); if (!buf) return false
  const f = path.join(dirOf(base), key + '.png')
  try {
    if (fs.existsSync(f) && fs.readFileSync(f).equals(buf)) { fs.utimesSync(f, new Date(), new Date()); return false } // değişmediyse yeniden yazılmaz
    fs.mkdirSync(dirOf(base), { recursive: true }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, f); prune(base); return true
  } catch { return false }
}
export function loadIcon(base: string, key: string): string | null {
  if (!KEY.test(key)) return null
  try { const f = path.join(dirOf(base), key + '.png'), st = fs.statSync(f); if (st.size > MAX_ICON) return null; const b = fs.readFileSync(f); return isPng(b) ? 'data:image/png;base64,' + b.toString('base64') : null } catch { return null }
}
export function removeIcon(base: string, key: string) { if (KEY.test(key)) try { fs.rmSync(path.join(dirOf(base), key + '.png'), { force: true }) } catch { /* yok say */ } }
// En eski dosyalar önce silinir: en çok MAX_FILES dosya ve MAX_TOTAL bayt
export function prune(base: string, maxFiles = MAX_FILES, maxTotal = MAX_TOTAL) {
  try {
    const d = dirOf(base), list = fs.readdirSync(d).filter(n => /^[0-9a-f]{24}\.png$/.test(n)).map(n => { const s = fs.statSync(path.join(d, n)); return { n, t: s.mtimeMs, s: s.size } }).sort((a, b) => b.t - a.t)
    let total = 0, count = 0
    for (const e of list) { total += e.s; count++; if (count > maxFiles || total > maxTotal) fs.rmSync(path.join(d, e.n), { force: true }) }
    for (const n of fs.readdirSync(d)) if (n.endsWith('.tmp')) fs.rmSync(path.join(d, n), { force: true })
  } catch { /* yok say */ }
}
