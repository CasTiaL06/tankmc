import fs from 'fs'
import path from 'path'
import { neoToMc } from './loaderinfo'
import type { Instance } from './modinstall'

// İndirilen Minecraft sürümleri: listeleme, kullanım kontrolü ve güvenli kaldırma.
// Yalnızca <oyun klasörü>/versions/<sürüm> klasörleri silinir; kitaplıklar, assets, dünyalar, profiller, modlar vb. asla silinmez.
export interface VerEntry { id: string; kind: 'vanilla' | 'loader'; mc: string; loader?: string }
const ID = /^[\w.\- ]{1,80}$/
export function parseEntry(id: string): VerEntry {
  let m = /^fabric-loader-[\w.]+?-(\d[\w.\-]*)$/.exec(id); if (m) return { id, kind: 'loader', mc: m[1], loader: 'fabric' }
  m = /^quilt-loader-[\w.]+?-(\d[\w.\-]*)$/.exec(id); if (m) return { id, kind: 'loader', mc: m[1], loader: 'quilt' }
  m = /^(\d[\w.\-]*?)-forge-[\w.\-]+$/.exec(id); if (m) return { id, kind: 'loader', mc: m[1], loader: 'forge' }
  m = /^neoforge-([\w.\-]+)$/.exec(id); if (m) { const mc = neoToMc(m[1]); return { id, kind: 'loader', mc: mc ?? '', loader: 'neoforge' } }
  return { id, kind: 'vanilla', mc: id }
}
export async function dirSize(dir: string, cap = 30000): Promise<number> {
  let total = 0, n = 0; const stack = [dir]
  while (stack.length && n < cap) {
    const d = stack.pop()!
    let ents: fs.Dirent[]; try { ents = await fs.promises.readdir(d, { withFileTypes: true }) } catch { continue }
    for (const e of ents) { if (++n > cap) break; const p = path.join(d, e.name); if (e.isSymbolicLink()) continue; if (e.isDirectory()) stack.push(p); else if (e.isFile()) { try { total += (await fs.promises.stat(p)).size } catch { /* yok say */ } } }
  }
  return total
}
export const usedBy = (insts: Instance[], e: VerEntry): string[] => insts.filter(i => (e.kind === 'vanilla' ? i.mc === e.id : i.mc === e.mc && i.loader === e.loader)).map(i => i.name)
export interface Plan { id: string; dirs: string[]; blockedBy: string[]; size: number; files: string[]; error?: string }
// Bir Vanilla sürümü kaldırılırsa, ona dayanan (aynı Minecraft sürümlü) yükleyici klasörleri de gider; hiçbir profil kullanmıyorsa
export async function plan(vdir: string, id: string, insts: Instance[]): Promise<Plan> {
  const out: Plan = { id, dirs: [], blockedBy: [], size: 0, files: [] }
  if (!ID.test(id) || id.includes('..')) return { ...out, error: 'Geçersiz sürüm adı' }
  let all: string[]; try { all = fs.readdirSync(vdir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name) } catch { return { ...out, error: 'Sürüm klasörü okunamadı' } }
  if (!all.includes(id)) return { ...out, error: 'Bu sürüm kurulu değil' }
  const target = parseEntry(id), dirs = [id]
  if (target.kind === 'vanilla') for (const n of all) { const e = parseEntry(n); if (e.kind === 'loader' && e.mc === id) dirs.push(n) }
  const block = new Set<string>()
  for (const d of dirs) for (const name of usedBy(insts, parseEntry(d))) block.add(name)
  out.dirs = dirs; out.blockedBy = [...block]
  for (const d of dirs) { out.size += await dirSize(path.join(vdir, d)); try { for (const f of fs.readdirSync(path.join(vdir, d)).slice(0, 12)) out.files.push(`${d}/${f}`) } catch { /* yok say */ } }
  return out
}
export async function remove(vdir: string, id: string, insts: Instance[], busy: boolean): Promise<{ freed: number; removed: string[] }> {
  if (busy) throw new Error('Oyun hazırlanırken veya çalışırken sürüm kaldırılamaz.')
  const p = await plan(vdir, id, insts); if (p.error) throw new Error(p.error)
  if (p.blockedBy.length) throw new Error(`Bu sürüm şu profiller tarafından kullanılıyor: ${p.blockedBy.join(', ')}. Önce profili silmen veya başka sürüme taşıman gerekir.`)
  const base = path.resolve(vdir) + path.sep
  for (const d of p.dirs) {
    const full = path.resolve(vdir, d)
    if (!full.startsWith(base) || path.dirname(full) !== path.resolve(vdir)) throw new Error('Güvensiz yol; silme iptal edildi.')
    if (fs.lstatSync(full).isSymbolicLink()) throw new Error('Sembolik bağlantı silinmez.')
  }
  for (const d of p.dirs) fs.rmSync(path.resolve(vdir, d), { recursive: true, force: true })
  return { freed: p.size, removed: p.dirs }
}
