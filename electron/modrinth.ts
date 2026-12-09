import { createHash } from 'crypto'
import { fetchBuffer } from './fetchbytes'

// Modrinth ücretsiz genel API'si (v2). Her istekte tanımlayıcı User-Agent gönderilir.
export const UA = 'TankClient/0.1.0 (open-source Minecraft launcher)'
export const LOADERS = ['fabric', 'forge', 'neoforge', 'quilt']
export const ID = /^[A-Za-z0-9_-]{1,64}$/
const BASE = 'https://api.modrinth.com/v2'
const HOSTS = new Set(['cdn.modrinth.com', 'github.com', 'raw.githubusercontent.com', 'gitlab.com'])
const SORTS = ['relevance', 'downloads', 'follows', 'newest', 'updated']

export const isAllowedUrl = (u: unknown): u is string => { try { const x = new URL(String(u)); return x.protocol === 'https:' && HOSTS.has(x.hostname) } catch { return false } }

export async function getJson(p: string, params: Record<string, string | number> = {}): Promise<any> {
  const u = new URL(BASE + p); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v))
  const r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) })
  if (!r.ok) throw new Error(r.status === 404 ? 'Modrinth’te bulunamadı' : r.status === 429 ? 'Modrinth istek sınırına ulaşıldı, biraz bekleyip tekrar dene' : `Modrinth hatası (${r.status})`)
  return r.json()
}
export async function getBytes(url: string, max = 300_000_000, opts: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}): Promise<Buffer> {
  if (!isAllowedUrl(url)) throw new Error('İzin verilmeyen indirme adresi')
  return fetchBuffer(url, { headers: { 'User-Agent': UA }, signal: opts.signal, onBytes: opts.onBytes, max, timeoutMs: 180000, label: decodeURIComponent(new URL(url).pathname.split('/').pop() ?? 'dosya') })
}
export function verifyHash(buf: Buffer, h?: { sha1?: string; sha512?: string }) {
  const ok = h?.sha512 ? createHash('sha512').update(buf).digest('hex') === h.sha512 : h?.sha1 ? createHash('sha1').update(buf).digest('hex') === h.sha1 : false
  if (!ok) throw new Error('İndirilen dosya doğrulanamadı (hash uyuşmuyor veya yok)')
}
// Yayın türü önceliği: release > beta > alpha (liste yeniden eskiye sıralı gelir)
export function pickVersion(list: any[]): any | null {
  for (const t of ['release', 'beta', 'alpha']) { const v = list.find(x => x?.version_type === t && x.files?.length); if (v) return v }
  return list.find(x => x?.files?.length) ?? null
}
const TYPES: Record<string, string> = { mod: 'mod', modpack: 'modpack', shader: 'shader', resourcepack: 'resourcepack', datapack: 'mod' } // veri paketleri Modrinth'te "datapack" yükleyicili projelerdir
export function facets(o: { type: string; mc?: string; loader?: string; category?: string }): string {
  const f: string[][] = [[`project_type:${TYPES[o.type] ?? 'mod'}`]]
  if (o.type === 'datapack') f.push(['categories:datapack'])
  if (o.mc && /^[\w.\-]{1,40}$/.test(o.mc)) f.push([`versions:${o.mc}`])
  if ((o.type === 'mod' || o.type === 'modpack') && o.loader && LOADERS.includes(o.loader)) f.push([`categories:${o.loader}`])
  if (o.category && /^[a-z0-9+-]{1,30}$/.test(o.category)) f.push([`categories:${o.category}`])
  return JSON.stringify(f)
}
export async function search(o: { query?: string; type?: string; mc?: string; loader?: string; category?: string; sort?: string; offset?: number }, api = getJson) {
  const r = await api('/search', { query: String(o?.query ?? '').slice(0, 100), facets: facets({ type: o?.type ?? 'mod', mc: o?.mc, loader: o?.loader, category: o?.category }), index: SORTS.includes(o?.sort ?? '') ? o.sort! : 'relevance', offset: Math.max(0, Math.min(1000, Math.trunc(Number(o?.offset) || 0))), limit: 20 })
  const img = (u: unknown) => (typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/') ? u : null)
  return { total: Number(r.total_hits) || 0, hits: (r.hits as any[]).map(h => ({ id: String(h.project_id), slug: String(h.slug), title: String(h.title), desc: String(h.description ?? ''), icon: img(h.icon_url), author: String(h.author ?? ''), downloads: Number(h.downloads) || 0, follows: Number(h.follows) || 0, cats: ((h.display_categories ?? []) as string[]).filter(c => !LOADERS.includes(c)).slice(0, 3), loaders: ((h.categories ?? []) as string[]).filter(c => LOADERS.includes(c)), cover: img(h.featured_gallery) ?? img(h.gallery?.[0]), updated: String(h.date_modified ?? '').slice(0, 10), type: String(h.project_type) })) }
}
export async function project(id: string, api = getJson) {
  if (!ID.test(id)) throw new Error('Geçersiz proje kimliği')
  const p = await api('/project/' + id), img = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/')
  const links: { label: string; url: string }[] = [] // yalnızca kaynak kodu bağlantısı (varsa)
  if (typeof p.source_url === 'string' && p.source_url.startsWith('https://github.com/')) links.push({ label: 'Kaynak kodu', url: p.source_url })
  return { project: { id: String(p.id), title: String(p.title), desc: String(p.description ?? ''), gallery: ((p.gallery ?? []) as any[]).filter(g => img(g.url)).slice(0, 6).map(g => ({ url: g.url as string, title: String(g.title ?? '') })), links, license: String(p.license?.name ?? ''), downloads: Number(p.downloads) || 0, client: String(p.client_side ?? ''), server: String(p.server_side ?? ''), loaders: ((p.loaders ?? []) as string[]).filter(l => LOADERS.includes(l)) } }
}

export async function postJson(p: string, body: unknown): Promise<any> {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) })
  if (!r.ok) throw new Error(r.status === 429 ? 'Modrinth istek sınırına ulaşıldı, biraz bekleyip tekrar dene' : `Modrinth hatası (${r.status})`)
  return r.json()
}
// Bir içerik türünün kategorileri (Modrinth etiket servisi)
export async function categories(kind: string, api = getJson): Promise<string[]> {
  if (kind === 'datapack') return []
  const r = await api('/tag/category')
  return (Array.isArray(r) ? r : []).filter((c: any) => c?.project_type === (TYPES[kind] ?? 'mod') && /^[a-z0-9+-]{1,30}$/.test(String(c.name))).map((c: any) => String(c.name))
}
const label = (s: unknown) => (typeof s === 'string' && /^[a-z0-9_-]{1,24}$/.test(s) ? s : null)
// Mod/paket/shader/kaynak paketi ayrıntıları: açıklama, görseller, lisans, tüm sürümler (değişiklik notu ve bağımlılıklarla)
export async function projectDetail(id: string, api = getJson) {
  if (!ID.test(id)) throw new Error('Geçersiz proje kimliği')
  const [p, vs] = await Promise.all([api('/project/' + id), api(`/project/${id}/version`)])
  const img = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/')
  const versions = ((Array.isArray(vs) ? vs : []) as any[]).slice(0, 100).map(v => ({
    id: String(v.id), number: String(v.version_number ?? '').slice(0, 40), name: String(v.name ?? '').slice(0, 80), type: ['release', 'beta', 'alpha'].includes(v.version_type) ? v.version_type as string : 'release',
    date: String(v.date_published ?? '').slice(0, 10), downloads: Number(v.downloads) || 0, changelog: String(v.changelog ?? '').slice(0, 2000),
    mc: (Array.isArray(v.game_versions) ? v.game_versions : []).slice(0, 100).map(String), loaders: (Array.isArray(v.loaders) ? v.loaders : []).map(label).filter((x: string | null): x is string => !!x),
    hasPack: !!v.files?.some((f: any) => /\.mrpack$/i.test(String(f.filename))),
    deps: ((Array.isArray(v.dependencies) ? v.dependencies : []) as any[]).filter(d => d?.project_id && ID.test(String(d.project_id))).slice(0, 20).map(d => ({ projectId: String(d.project_id), type: String(d.dependency_type) })) }))
  const depIds = [...new Set(versions.flatMap(v => v.deps.map(d => d.projectId)))].slice(0, 100), depNames: Record<string, string> = {}
  if (depIds.length) { try { for (const q of await api('/projects', { ids: JSON.stringify(depIds) })) depNames[String(q.id)] = String(q.title).slice(0, 80) } catch { /* adlar alınamadı */ } }
  const links: { label: string; url: string }[] = []
  if (typeof p.source_url === 'string' && p.source_url.startsWith('https://github.com/')) links.push({ label: 'Kaynak kodu', url: p.source_url })
  return { project: {
    id: String(p.id), slug: String(p.slug ?? ''), type: String(p.project_type ?? ''), title: String(p.title), desc: String(p.description ?? ''), body: String(p.body ?? '').slice(0, 20000),
    gallery: ((Array.isArray(p.gallery) ? p.gallery : []) as any[]).filter(g => img(g?.url)).slice(0, 12).map(g => ({ url: g.url as string, title: String(g.title ?? '').slice(0, 80) })),
    links, license: String(p.license?.name ?? ''), downloads: Number(p.downloads) || 0, follows: Number(p.followers) || 0, client: String(p.client_side ?? ''), server: String(p.server_side ?? ''),
    loaders: ((Array.isArray(p.loaders) ? p.loaders : []) as unknown[]).map(label).filter((x): x is string => !!x), categories: ((Array.isArray(p.categories) ? p.categories : []) as unknown[]).map(label).filter((x): x is string => !!x),
    gameVersions: ((Array.isArray(p.game_versions) ? p.game_versions : []) as unknown[]).map(String).slice(-80), versions, depNames } }
}

