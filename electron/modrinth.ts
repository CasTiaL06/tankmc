import { createHash } from 'crypto'
import { fetchBuffer } from './fetchbytes'

// Modrinth ücretsiz genel API'si (v2). Her istekte tanımlayıcı User-Agent gönderilir.
export const UA = 'TankClient/0.2.0 (open-source Minecraft launcher)'
export const LOADERS = ['fabric', 'forge', 'neoforge', 'quilt']
export const ID = /^[A-Za-z0-9_-]{1,64}$/
const BASE = 'https://api.modrinth.com/v2'
const HOSTS = new Set(['cdn.modrinth.com', 'github.com', 'raw.githubusercontent.com', 'gitlab.com'])
const SORTS = ['relevance', 'downloads', 'follows', 'newest', 'updated']

export const isAllowedUrl = (u: unknown): u is string => { try { const x = new URL(String(u)); return x.protocol === 'https:' && HOSTS.has(x.hostname) } catch { return false } }

export type ApiKind = 'network' | 'ratelimit' | 'notfound' | 'api'
export class ApiError extends Error { kind: ApiKind; constructor(m: string, kind: ApiKind) { super(m); this.kind = kind } }
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
// Aynı anda yapılan özdeş istekler tek istekte birleşir; sonuçlar kısa süre önbellekte tutulur (en çok 300 kayıt)
const inflight = new Map<string, Promise<any>>(), cache = new Map<string, { at: number; v: any; n: number }>()
let cacheBytes = 0; const CACHE_BYTES = 6 * 1024 * 1024, ITEM_MAX = 300 * 1024 // büyük yanıtlar (tam sürüm listeleri) önbelleğe alınmaz; toplam en çok 6 MB
const ttl = (p: string) => (p.startsWith('/search') ? 90_000 : p.startsWith('/tag') ? 3_600_000 : 300_000)
export const clearApiCache = () => { cache.clear(); inflight.clear(); cacheBytes = 0 }
export async function getJson(p: string, params: Record<string, string | number> = {}): Promise<any> {
  const u = new URL(BASE + p); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v))
  const key = u.href, hit = cache.get(key)
  if (hit && Date.now() - hit.at < ttl(p)) return hit.v
  const dup = inflight.get(key); if (dup) return dup
  const run = (async () => {
    for (let attempt = 0; ; attempt++) {
      let r: Response
      try { r = await fetch(u, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) }) }
      catch { if (attempt < 1) { await sleep(400); continue } throw new ApiError('Modrinth’e ulaşılamadı. İnternet bağlantını kontrol et.', 'network') }
      if (r.status === 429 && attempt < 2) { const ra = Number(r.headers.get('retry-after')); await sleep(Math.min(8000, Number.isFinite(ra) && ra > 0 ? ra * 1000 : 1500)); continue }
      if (r.status >= 500 && attempt < 1) { await sleep(500); continue }
      if (!r.ok) throw r.status === 404 ? new ApiError('Modrinth’te bulunamadı', 'notfound') : r.status === 429 ? new ApiError('Modrinth istek sınırına ulaşıldı, biraz bekleyip tekrar dene', 'ratelimit') : new ApiError(`Modrinth hatası (${r.status})`, 'api')
      const txt = await r.text(), v = JSON.parse(txt), n = txt.length
      if (n <= ITEM_MAX) { cache.set(key, { at: Date.now(), v, n }); cacheBytes += n; while ((cacheBytes > CACHE_BYTES || cache.size > 300) && cache.size) { const k = cache.keys().next().value as string; cacheBytes -= cache.get(k)!.n; cache.delete(k) } }
      return v
    }
  })().finally(() => inflight.delete(key))
  inflight.set(key, run); return run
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
  if (!r.ok) throw new ApiError(r.status === 429 ? 'Modrinth istek sınırına ulaşıldı, biraz bekleyip tekrar dene' : `Modrinth hatası (${r.status})`, r.status === 429 ? 'ratelimit' : 'api')
  return r.json()
}
// Bir içerik türünün kategorileri (Modrinth etiket servisi)
export async function categories(kind: string, api = getJson): Promise<string[]> {
  if (kind === 'datapack') return []
  const r = await api('/tag/category')
  return (Array.isArray(r) ? r : []).filter((c: any) => c?.project_type === (TYPES[kind] ?? 'mod') && /^[a-z0-9+-]{1,30}$/.test(String(c.name))).map((c: any) => String(c.name))
}
const label = (s: unknown) => (typeof s === 'string' && /^[a-z0-9_-]{1,24}$/.test(s) ? s : null)
const licenseName = (l: any) => { const n = String(l?.name ?? '').trim(); if (n) return n.slice(0, 80); const id = String(l?.id ?? '').trim().replace(/^LicenseRef-/, '').replace(/-/g, ' '); return id.slice(0, 80) }
// Sürüm kaydı (liste için hafif): değişiklik notu yalnızca istenirse (ayrıntıda ilk sürümler, gerisi açılınca alınır)
export function compactVersion(v: any, changelog = false) {
  return {
    id: String(v.id), number: String(v.version_number ?? '').slice(0, 40), name: String(v.name ?? '').slice(0, 80), type: ['release', 'beta', 'alpha'].includes(v.version_type) ? v.version_type as string : 'release',
    date: String(v.date_published ?? '').slice(0, 10), downloads: Number(v.downloads) || 0, changelog: changelog ? String(v.changelog ?? '').slice(0, 2000) : '',
    mc: (Array.isArray(v.game_versions) ? v.game_versions : []).slice(0, 200).map(String), loaders: (Array.isArray(v.loaders) ? v.loaders : []).map(label).filter((x: string | null): x is string => !!x),
    hasPack: !!v.files?.some((f: any) => /\.mrpack$/i.test(String(f.filename))),
    deps: ((Array.isArray(v.dependencies) ? v.dependencies : []) as any[]).filter(d => d?.project_id && ID.test(String(d.project_id))).slice(0, 20).map(d => ({ projectId: String(d.project_id), type: String(d.dependency_type) })) }
}
// Hedef profile (Minecraft sürümü + yükleyici) uyumlu sürümler SUNUCUDA süzülür; görüntülenen liste uzunluğundan bağımsızdır.
export async function compatVersions(o: { pid: string; kind: string; mc?: string; loader?: string }, api = getJson) {
  if (!ID.test(o.pid)) throw new Error('Geçersiz proje kimliği')
  const q: Record<string, string> = {}
  if (o.kind !== 'modpack') { if (!o.mc || !/^[\w.\- ]{1,40}$/.test(o.mc)) throw new Error('Geçersiz Minecraft sürümü'); q.game_versions = JSON.stringify([o.mc]) }
  if (o.kind === 'mod' && o.loader && o.loader !== 'vanilla') { if (!LOADERS.includes(o.loader)) throw new Error('Geçersiz yükleyici'); q.loaders = JSON.stringify([o.loader]) }
  const raw = ((await api(`/project/${o.pid}/version`, q)) as any[]).filter(v => v?.files?.length && (o.kind !== 'modpack' || v.files.some((f: any) => /\.mrpack$/i.test(String(f.filename)))))
  // yanıt süzgeci yok sayılmış olsa bile yerel doğrulama: mod/içerik sürümleri gerçekten hedefle eşleşmeli
  const ok = raw.filter(v => o.kind === 'modpack' || (Array.isArray(v.game_versions) && v.game_versions.includes(o.mc) && (o.kind !== 'mod' || !o.loader || o.loader === 'vanilla' || (Array.isArray(v.loaders) && v.loaders.includes(o.loader)))))
  const rec = pickVersion(ok)
  return { versions: ok.slice(0, 300).map(v => compactVersion(v, false)), total: ok.length, recommended: rec ? String(rec.id) : null }
}
export async function versionChangelog(id: string, api = getJson) {
  if (!ID.test(id)) throw new Error('Geçersiz sürüm kimliği')
  const v = await api('/version/' + id); return { changelog: String(v?.changelog ?? '').slice(0, 6000) }
}
// Mod/paket/shader/kaynak paketi ayrıntıları: açıklama, görseller, lisans ve TÜM sürümler (hafif kayıtlar)
export async function projectDetail(id: string, api = getJson) {
  if (!ID.test(id)) throw new Error('Geçersiz proje kimliği')
  const [p, vs, mem] = await Promise.all([api('/project/' + id), api(`/project/${id}/version`), Promise.resolve(api(`/project/${id}/members`)).catch(() => null)])
  const owner = (Array.isArray(mem) ? mem : []).find((x: any) => x?.role === 'Owner' && x?.user?.username) ?? (Array.isArray(mem) ? mem : []).find((x: any) => x?.user?.username)
  const img = (u: unknown): u is string => typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/')
  const all = (Array.isArray(vs) ? vs : []) as any[]
  const versions = all.slice(0, 1500).map((v, i) => compactVersion(v, i < 25))
  const depIds = [...new Set(versions.slice(0, 200).flatMap(v => v.deps.map(d => d.projectId)))].slice(0, 100), depNames: Record<string, string> = {}
  if (depIds.length) { try { for (const q of await api('/projects', { ids: JSON.stringify(depIds) })) depNames[String(q.id)] = String(q.title).slice(0, 80) } catch { /* adlar alınamadı */ } }
  const links: { label: string; url: string }[] = []
  const lk = (u: unknown, label: string) => { if (typeof u === 'string' && /^https:\/\/(github\.com|gitlab\.com|discord\.gg|discord\.com|modrinth\.com|ko-fi\.com|patreon\.com|www\.patreon\.com|buymeacoffee\.com|www\.buymeacoffee\.com)\//.test(u)) links.push({ label, url: u }) }
  lk(p.source_url, 'Kaynak kodu'); lk(p.issues_url, 'Hata bildirimi'); lk(p.wiki_url, 'Wiki'); lk(p.discord_url, 'Discord')
  for (const d of Array.isArray(p.donation_urls) ? p.donation_urls.slice(0, 3) : []) lk(d?.url, 'Bağış')
  return { project: {
    author: String(owner?.user?.username ?? '').slice(0, 40), id: String(p.id), slug: String(p.slug ?? ''), type: String(p.project_type ?? ''), title: String(p.title), desc: String(p.description ?? ''), body: String(p.body ?? '').slice(0, 30000),
    gallery: ((Array.isArray(p.gallery) ? p.gallery : []) as any[]).filter(g => img(g?.url)).slice(0, 12).map(g => ({ url: g.url as string, title: String(g.title ?? '').slice(0, 80) })),
    links, license: licenseName(p.license), downloads: Number(p.downloads) || 0, follows: Number(p.followers) || 0, client: String(p.client_side ?? ''), server: String(p.server_side ?? ''),
    loaders: ((Array.isArray(p.loaders) ? p.loaders : []) as unknown[]).map(label).filter((x): x is string => !!x), categories: ((Array.isArray(p.categories) ? p.categories : []) as unknown[]).map(label).filter((x): x is string => !!x),
    gameVersions: ((Array.isArray(p.game_versions) ? p.game_versions : []) as unknown[]).map(String).slice(-120), versions, depNames } }
}
