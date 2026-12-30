import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { isAllowedUrl, LOADERS, pickVersion, verifyHash } from './modrinth'
import { safeJoin } from './launchargs'
import { readZip } from './zip'
import type { ZipEntry } from './zip'

export interface ModRec { projectId: string; versionId: string; title: string; version: string; file: string; icon: string | null; enabled: boolean; dep: boolean; pack?: boolean; needs?: string[] }
export type CKind = 'shader' | 'resourcepack' | 'datapack'
export interface ContentRec { kind: CKind; projectId: string; versionId: string; title: string; version: string; file: string; icon: string | null; world?: string }
export interface Instance {
  id: string; name: string; mc: string; loader: string; loaderVersion?: string; ramMb?: number; javaPath?: string; biome?: string
  mods: ModRec[]; content?: ContentRec[]; packFiles?: string[]; icon?: string | null; forMc?: string; pack?: { projectId: string; versionId: string }
}
export interface Api {
  getJson(p: string, params?: Record<string, string | number>): Promise<any>; getBytes(url: string, size?: number): Promise<Buffer>
  postJson?(p: string, body: unknown): Promise<any>
}
export interface Ctx { root: string; api: Api }

export const ID = /^[\w-]{1,64}$/, MC = /^[\w.\-]{1,40}$/
const FILE = /^[\w.+() \[\]-]{1,150}\.jar$/, ZIPF = /^[\w.+() \[\]'-]{1,150}\.zip$/, LV = /^[\w.\-+]{1,40}$/, BADW = /[\\/:*?"<>|\u0000-\u001f]/
const LOADER_SET = ['vanilla', ...LOADERS], CKINDS = ['shader', 'resourcepack', 'datapack']
const img = (u: unknown) => (typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/') ? u : null)
const listFile = (c: Ctx) => path.join(c.root, 'instances.json')
export const instDir = (c: Ctx, id: string) => safeJoin(path.join(c.root, 'instances'), id)
export const profileDir = (c: Ctx, id: string) => instDir(c, id)
const modsDir = (c: Ctx, i: Instance) => path.join(instDir(c, i.id), 'mods')

export function cleanInstance(x: any): Instance | null {
  if (!x || !ID.test(String(x.id)) || typeof x.name !== 'string' || !MC.test(String(x.mc)) || !LOADER_SET.includes(x.loader)) return null
  const mods: ModRec[] = (Array.isArray(x.mods) ? x.mods : []).filter((m: any) => m && ID.test(String(m.projectId)) && FILE.test(String(m.file))).slice(0, 2000).map((m: any) => ({
    projectId: m.projectId, versionId: String(m.versionId ?? '').slice(0, 64), title: String(m.title ?? m.file).slice(0, 80), version: String(m.version ?? '').slice(0, 40), file: m.file,
    icon: img(m.icon), enabled: m.enabled !== false, dep: m.dep === true, pack: m.pack === true ? true : undefined, needs: Array.isArray(m.needs) ? m.needs.filter((x: unknown) => ID.test(String(x))).slice(0, 30) : undefined }))
  const content: ContentRec[] = (Array.isArray(x.content) ? x.content : []).filter((m: any) => m && CKINDS.includes(m.kind) && ID.test(String(m.projectId)) && ZIPF.test(String(m.file)) && (m.world === undefined || (typeof m.world === 'string' && !BADW.test(m.world) && m.world.length <= 64 && m.world !== '.' && m.world !== '..'))).slice(0, 500).map((m: any) => ({
    kind: m.kind, projectId: m.projectId, versionId: String(m.versionId ?? '').slice(0, 64), title: String(m.title ?? m.file).slice(0, 80), version: String(m.version ?? '').slice(0, 40), file: m.file, icon: img(m.icon), world: m.world }))
  const packFiles = (Array.isArray(x.packFiles) ? x.packFiles : []).filter((p: unknown) => typeof p === 'string' && p.length <= 300).slice(0, 3000) as string[]
  return {
    id: x.id, name: x.name.slice(0, 40), mc: x.mc, loader: x.loader, mods, icon: img(x.icon), biome: typeof x.biome === 'string' && ['grass', 'nether', 'end', 'snow', 'desert', 'cave'].includes(x.biome) ? x.biome : undefined,
    loaderVersion: typeof x.loaderVersion === 'string' && LV.test(x.loaderVersion) && x.loader !== 'vanilla' ? x.loaderVersion : undefined,
    ramMb: typeof x.ramMb === 'number' && x.ramMb >= 1024 && x.ramMb <= 65536 ? Math.round(x.ramMb) : undefined,
    javaPath: typeof x.javaPath === 'string' && x.javaPath.length <= 260 && /\.exe$/i.test(x.javaPath) ? x.javaPath : undefined,
    content: content.length ? content : undefined, packFiles: packFiles.length ? packFiles : undefined,
    forMc: typeof x.forMc === 'string' && MC.test(x.forMc) ? x.forMc : undefined,
    pack: x.pack && ID.test(String(x.pack.projectId)) ? { projectId: x.pack.projectId, versionId: String(x.pack.versionId ?? '').slice(0, 64) } : undefined,
  }
}
export function loadAll(c: Ctx): Instance[] {
  try { const r = JSON.parse(fs.readFileSync(listFile(c), 'utf8')); return Array.isArray(r) ? r.map(cleanInstance).filter((x): x is Instance => !!x) : [] } catch { return [] }
}
export const commit = (c: Ctx, l: Instance[]) => { fs.mkdirSync(c.root, { recursive: true }); const t = listFile(c) + '.tmp'; fs.writeFileSync(t, JSON.stringify(l, null, 2)); fs.renameSync(t, listFile(c)) }
let chain: Promise<unknown> = Promise.resolve()
// Profil işlemleri sırayla çalışır (aynı anda iki yazma olmaz)
export function lock<T>(f: () => Promise<T>): Promise<T> { const r = chain.then(f); chain = r.catch(() => {}); return r }
export const get = (c: Ctx, id: string) => { if (!ID.test(id)) throw new Error('Geçersiz profil'); const l = loadAll(c), i = l.find(x => x.id === id); if (!i) throw new Error('Profil bulunamadı'); return { l, i } }
const versionsFor = (c: Ctx, i: Instance, pid: string): Promise<any[]> => { if (!ID.test(pid)) throw new Error('Geçersiz mod kimliği'); return c.api.getJson(`/project/${pid}/version`, { loaders: JSON.stringify([i.loader]), game_versions: JSON.stringify([i.mc]) }) }
function pickFile(ver: any) {
  const f = (ver.files ?? []).find((x: any) => x.primary) ?? ver.files?.[0]
  if (!f || !isAllowedUrl(f.url)) throw new Error('Güvenli indirme adresi bulunamadı')
  const name = String(f.filename).replace(/[^\w.+() \[\]-]/g, '_')
  if (!FILE.test(name)) throw new Error('Geçersiz dosya adı: ' + f.filename)
  return { url: f.url as string, name, hashes: f.hashes, size: Number.isFinite(f.size) ? (f.size as number) : undefined }
}

// ---- Profil yönetimi ----
export const createInstance = (c: Ctx, name: string, mc: string, loader: string, loaderVersion?: string) => lock(async () => {
  name = String(name).trim().slice(0, 40)
  if (!name || !MC.test(mc) || !LOADER_SET.includes(loader)) throw new Error('Geçersiz profil bilgisi')
  if (loaderVersion && (!LV.test(loaderVersion) || loader === 'vanilla')) throw new Error('Geçersiz yükleyici sürümü')
  const l = loadAll(c); if (l.length >= 50) throw new Error('En fazla 50 profil oluşturulabilir')
  const instance: Instance = { id: crypto.randomUUID(), name, mc, loader, mods: [], loaderVersion: loaderVersion || undefined }
  fs.mkdirSync(path.join(instDir(c, instance.id), 'mods'), { recursive: true }); l.push(instance); commit(c, l)
  return { instance }
})
export const deleteInstance = (c: Ctx, id: string) => lock(async () => {
  const { l } = get(c, id); fs.rmSync(instDir(c, id), { recursive: true, force: true }); commit(c, l.filter(x => x.id !== id)); return {}
})
// Ad, RAM, Java yolu ve yükleyici sürümü düzenlenir. Minecraft sürümü ve yükleyici türü değiştirilemez (modlar uyumsuz kalır): yeni profil oluşturulur.
export const BIOMES = ['grass', 'nether', 'end', 'snow', 'desert', 'cave']
export const updateInstance = (c: Ctx, id: string, patch: { name?: unknown; ramMb?: unknown; javaPath?: unknown; loaderVersion?: unknown; biome?: unknown }) => lock(async () => {
  const { l, i } = get(c, id)
  if (patch.name !== undefined) { const n = String(patch.name).trim().slice(0, 40); if (!n) throw new Error('Profil adı boş olamaz'); i.name = n }
  if (patch.ramMb !== undefined) { if (patch.ramMb === null) i.ramMb = undefined; else { const r = Number(patch.ramMb); if (!Number.isFinite(r) || r < 1024 || r > 65536) throw new Error('RAM 1024–65536 MB arasında olmalı'); i.ramMb = Math.round(r) } }
  if (patch.javaPath !== undefined) { const j = String(patch.javaPath ?? ''); if (j === '') i.javaPath = undefined; else if (j.length > 260 || !/\.exe$/i.test(j)) throw new Error('Java yolu bir .exe dosyası olmalı'); else i.javaPath = j }
  if (patch.loaderVersion !== undefined) { const v = String(patch.loaderVersion ?? ''); if (v === '') i.loaderVersion = undefined; else if (i.loader === 'vanilla' || !LV.test(v)) throw new Error('Geçersiz yükleyici sürümü'); else i.loaderVersion = v }
  if (patch.biome !== undefined) { const b = String(patch.biome ?? ''); if (b === '') i.biome = undefined; else if (!BIOMES.includes(b)) throw new Error('Geçersiz profil simgesi'); else i.biome = b }
  commit(c, l); return { instance: i }
})
export const duplicateInstance = (c: Ctx, id: string) => lock(async () => {
  const { l, i } = get(c, id); if (l.length >= 50) throw new Error('En fazla 50 profil oluşturulabilir')
  const copy: Instance = { ...JSON.parse(JSON.stringify(i)), id: crypto.randomUUID(), name: `${i.name} (kopya)`.slice(0, 40) }
  await fs.promises.cp(instDir(c, i.id), instDir(c, copy.id), { recursive: true })
  l.push(copy); commit(c, l); return { instance: copy }
})

// ---- Mod kurulumu ----
type W = { titles: string[]; files: string[] }
async function add(c: Ctx, i: Instance, pid: string, ver: any, dep: boolean, w: W, depth = 0): Promise<void> {
  if (i.mods.some(m => m.projectId === pid)) return
  if (i.mods.length >= 300) throw new Error('Profil mod sınırına ulaştı (300)')
  const f = pickFile(ver)
  if (i.mods.some(m => m.file === f.name)) throw new Error('Aynı adlı başka bir mod dosyası zaten var: ' + f.name)
  const p = await c.api.getJson('/project/' + pid), title = String(p.title ?? f.name)
  // çakışma denetimi: bu sürümün "uyumsuz" olarak bildirdiği bir mod zaten kuruluysa kurulum yapılmaz
  for (const d of ver.dependencies ?? []) {
    if (d.dependency_type !== 'incompatible') continue
    const k = i.mods.find(m => m.projectId === d.project_id)
    if (k) throw new Error(`“${title}” ile kurulu “${k.title}” modu birbiriyle çakışıyor (mod geliştiricisi uyumsuz olarak işaretlemiş)`)
  }
  const buf = await c.api.getBytes(f.url, f.size); verifyHash(buf, f.hashes)
  const dir = modsDir(c, i); fs.mkdirSync(dir, { recursive: true })
  const dest = safeJoin(dir, f.name); fs.writeFileSync(dest, buf); w.files.push(dest)
  const needs = [...new Set((ver.dependencies ?? []).filter((d: any) => d.dependency_type === 'required' && ID.test(String(d.project_id))).map((d: any) => String(d.project_id)))] as string[]
  i.mods.push({ projectId: pid, versionId: String(ver.id).slice(0, 64), title: title.slice(0, 80), version: String(ver.version_number ?? '').slice(0, 40), file: f.name, icon: img(p.icon_url), enabled: true, dep, needs })
  w.titles.push(title)
  await addDeps(c, i, ver, w, depth)
}
// Zorunlu bağımlılıkları kurar: belirtilen sürüm profille uyumlu değilse uyumlu sürüm aranır; uyumsuz sürüm asla kurulmaz
async function addDeps(c: Ctx, i: Instance, ver: any, w: W, depth: number): Promise<void> {
  if (depth >= 4) return
  for (const d of ver.dependencies ?? []) {
    if (d.dependency_type !== 'required' || !ID.test(String(d.project_id)) || i.mods.some(m => m.projectId === d.project_id)) continue
    let dv = d.version_id && ID.test(String(d.version_id)) ? await c.api.getJson('/version/' + d.version_id) : null
    if (!dv || dv.project_id !== d.project_id || !dv.game_versions?.includes(i.mc) || !dv.loaders?.includes(i.loader) || !dv.files?.length) dv = pickVersion(await versionsFor(c, i, d.project_id))
    if (!dv) throw new Error(`Gerekli bağımlılık (${d.project_id}) ${i.mc} / ${i.loader} ile uyumlu değil`)
    await add(c, i, d.project_id, dv, true, w, depth + 1)
  }
}
export const installMod = (c: Ctx, instId: string, pid: string, versionId?: string) => lock(async () => {
  const { l, i } = get(c, instId)
  if (i.loader === 'vanilla') throw new Error('Vanilla profile mod kurulamaz. Fabric, Forge, NeoForge veya Quilt profili seç.')
  let ver: any
  if (versionId) {
    // Kullanıcının seçtiği sürüm: bu projeye ait ve profilin Minecraft sürümü/loader'ı ile uyumlu olmalı
    if (!ID.test(versionId)) throw new Error('Geçersiz sürüm kimliği')
    ver = await c.api.getJson('/version/' + versionId)
    if (ver?.project_id !== pid || !ver.loaders?.includes(i.loader) || !ver.game_versions?.includes(i.mc) || !ver.files?.length) throw new Error('Seçilen sürüm bu profille uyumlu değil')
  } else ver = pickVersion(await versionsFor(c, i, pid))
  if (!ver) throw new Error(`Bu mod ${i.mc} / ${i.loader} ile uyumlu değil`)
  const w: W = { titles: [], files: [] }
  try { await add(c, i, pid, ver, false, w); commit(c, l) } catch (e) { w.files.forEach(f => fs.rmSync(f, { force: true })); throw e }
  return { installed: w.titles, instance: i }
})
const rec = (i: Instance, pid: string) => { const m = i.mods.find(x => x.projectId === pid); if (!m) throw new Error('Mod bu profilde kurulu değil'); return m }
// Bu modu gerektiren, etkin başka modlar (yalnızca 'needs' kaydı olanlar bilinir)
export const dependentsOf = (i: Instance, pid: string) => i.mods.filter(x => x.projectId !== pid && x.enabled && x.needs?.includes(pid)).map(x => x.title)
export class DependentsError extends Error { kind = 'dependents'; list: string[]; constructor(list: string[]) { super(`Bu mod şu modlar tarafından gerekli: ${list.join(', ')}. Yine de devam edersen bu modlar oyunda hata verebilir.`); this.list = list } }
export const removeMod = (c: Ctx, instId: string, pid: string, force = false) => lock(async () => {
  const { l, i } = get(c, instId), m = rec(i, pid), p = safeJoin(modsDir(c, i), m.file)
  const dep = dependentsOf(i, pid); if (dep.length && !force) throw new DependentsError(dep)
  fs.rmSync(p, { force: true }); fs.rmSync(p + '.disabled', { force: true }); i.mods = i.mods.filter(x => x !== m); commit(c, l); return { instance: i }
})
export const toggleMod = (c: Ctx, instId: string, pid: string, force = false) => lock(async () => {
  const { l, i } = get(c, instId), m = rec(i, pid), on = safeJoin(modsDir(c, i), m.file), off = on + '.disabled'
  if (m.enabled) { const dep = dependentsOf(i, pid); if (dep.length && !force) throw new DependentsError(dep) }
  if (m.enabled) { if (fs.existsSync(on)) fs.renameSync(on, off) } else if (fs.existsSync(off)) fs.renameSync(off, on)
  m.enabled = !m.enabled; commit(c, l); return { instance: i }
})
// Toplu kontrol: tek mod kontrolüyle AYNI kurallar (pickUpdate: uyumlu, daha yeni tarihli, tür politikası). Doğrulanamayanlar "güncelleme yok" sayılmaz, ayrı sayılır.
export const checkUpdates = (c: Ctx, instId: string) => lock(async () => {
  const { i } = get(c, instId), updates: { projectId: string; from: string; to: string }[] = []
  const list = i.mods.filter(m => !m.projectId.startsWith('file-')).slice(0, 100); let k = 0, failed = 0, unverified = 0
  await Promise.all(Array.from({ length: 4 }, async () => { while (k < list.length) { const m = list[k++]
    try {
      const vs = await versionsFor(c, i, m.projectId); let cur = vs.find((v: any) => v.id === m.versionId) ?? null
      if (!cur) { try { cur = await c.api.getJson('/version/' + m.versionId) } catch { cur = null } }
      const r = pickUpdate(vs, cur); if (r.status === 'update' && r.latest) updates.push({ projectId: m.projectId, from: m.version, to: String(r.latest.version_number) }); else if (r.status === 'unverified') unverified++
    } catch { failed++ } } }))
  return { updates, failed, unverified }
})
// Profilin mods klasörü (yoksa oluşturulur); yalnızca profil dizini içinde
export function modsFolder(c: Ctx, instId: string): string { const { i } = get(c, instId), d = modsDir(c, i); fs.mkdirSync(d, { recursive: true }); return d }
// Kurulu mod dosyasının boyutu (etkin ya da .disabled); dosya yoksa null
export function modFileSize(c: Ctx, instId: string, pid: string): number | null {
  const { i } = get(c, instId), m = rec(i, pid)
  try { return fs.statSync(safeJoin(modsDir(c, i), m.file + (m.enabled ? '' : '.disabled'))).size } catch { return null }
}
// ---- Güncelleme ve sürüm değiştirme ----
const reqDeps = (v: any): string[] => [...new Set((v?.dependencies ?? []).filter((d: any) => d.dependency_type === 'required' && ID.test(String(d.project_id))).map((d: any) => String(d.project_id)))] as string[]
const TS = (v: any) => { const t = Date.parse(String(v?.date_published ?? '')); return Number.isFinite(t) ? t : NaN }
export type UpdateStatus = 'current' | 'update' | 'none' | 'unverified'
// Güncelleme önerisi: yalnızca profille uyumlu (liste zaten süzülmüş), kurulu sürümden YENİ tarihli ve tür politikasına uygun sürüm.
// Kararlı (release) kullanan kullanıcıya beta/alpha dayatılmaz; beta kullanan beta veya kararlı, alpha kullanan hepsini alır.
export function pickUpdate(compat: any[], installed: any | null): { status: UpdateStatus; latest: any | null } {
  if (!compat.length) return { status: 'none', latest: null }
  if (!installed || !Number.isFinite(TS(installed))) return { status: 'unverified', latest: null } // kurulu sürümün tarihi bilinmiyorsa "daha yeni" denemez
  const rank: Record<string, number> = { release: 0, beta: 1, alpha: 2 }, allow = rank[installed.version_type] ?? 0
  const cands = compat.filter(v => v?.files?.length && (rank[v.version_type] ?? 0) <= allow && TS(v) > TS(installed) && v.id !== installed.id).sort((a, b) => TS(b) - TS(a))
  return cands.length ? { status: 'update', latest: cands[0] } : { status: 'current', latest: null }
}
export const checkOne = (c: Ctx, instId: string, pid: string) => lock(async () => {
  const { i } = get(c, instId), m = rec(i, pid)
  if (m.projectId.startsWith('file-') || !m.versionId) return { status: 'unverified' as const, local: true }
  let list: any[]; try { list = await versionsFor(c, i, pid) } catch (e) { return { status: 'error' as const, message: (e as Error).message, kind: (e as { kind?: string }).kind } } // API hatası "güncel" demek değildir
  let cur = list.find(v => v.id === m.versionId) ?? null; if (!cur) { try { cur = await c.api.getJson('/version/' + m.versionId) } catch { cur = null } }
  const r = pickUpdate(list, cur), missing = r.latest ? reqDeps(r.latest).filter(d => !i.mods.some(x => x.projectId === d)) : []
  const names: Record<string, string> = {}; if (missing.length) { try { for (const q of await c.api.getJson('/projects', { ids: JSON.stringify(missing) })) names[String(q.id)] = String(q.title).slice(0, 80) } catch { /* adlar alınamadı */ } }
  return { status: r.status, latest: r.latest ? { id: String(r.latest.id), number: String(r.latest.version_number ?? ''), type: String(r.latest.version_type ?? 'release'), date: String(r.latest.date_published ?? '').slice(0, 10) } : undefined, missingDeps: missing.map(id => ({ projectId: id, title: names[id] ?? id })) }
})
// Güvenli sürüm değiştirme: önce indir+doğrula, bağımlılıkları kur, eski dosyayı kenara al, yenisini yerine koy; her hatada geri al.
export const changeVersion = (c: Ctx, instId: string, pid: string, versionId?: string) => lock(async () => {
  const { l, i } = get(c, instId), m = rec(i, pid)
  if (m.projectId.startsWith('file-') || !m.versionId) throw new Error('Bu mod Modrinth ile eşleşmediği için güncellenemez veya sürümü değiştirilemez')
  let ver: any
  if (versionId) {
    if (!ID.test(versionId)) throw new Error('Geçersiz sürüm kimliği')
    ver = await c.api.getJson('/version/' + versionId)
    if (ver?.project_id !== pid || !ver.loaders?.includes(i.loader) || !ver.game_versions?.includes(i.mc) || !ver.files?.length) throw new Error('Seçilen sürüm bu profille uyumlu değil')
  } else {
    const list = await versionsFor(c, i, pid); let cur: any = list.find((v: any) => v.id === m.versionId) ?? null
    if (!cur) { try { cur = await c.api.getJson('/version/' + m.versionId) } catch { cur = null } }
    ver = pickUpdate(list, cur).latest; if (!ver) throw new Error('Uyumlu bir güncelleme bulunamadı')
  }
  if (ver.id === m.versionId) throw new Error('Bu sürüm zaten kurulu')
  const f = pickFile(ver); if (f.name !== m.file && i.mods.some(x => x.file === f.name)) throw new Error('Aynı adlı başka bir mod dosyası var')
  for (const d of ver.dependencies ?? []) { if (d.dependency_type !== 'incompatible') continue; const k = i.mods.find(x => x.projectId === d.project_id); if (k) throw new Error(`Bu sürüm kurulu “${k.title}” modu ile çakışıyor (geliştirici uyumsuz olarak işaretlemiş)`) }
  const buf = await c.api.getBytes(f.url, f.size); verifyHash(buf, f.hashes) // eski dosyaya dokunmadan önce doğrulanır
  const w: W = { titles: [], files: [] }, dir = modsDir(c, i), sfx = m.enabled ? '' : '.disabled', dest = safeJoin(dir, f.name + sfx), old = safeJoin(dir, m.file + sfx), tmp = dest + '.tc-new', bak = old + '.tc-old'
  const prev = { versionId: m.versionId, version: m.version, file: m.file, needs: m.needs }, nBefore = i.mods.length; let swapped = false
  try {
    await addDeps(c, i, ver, w, 0) // eksik zorunlu bağımlılıklar (uyumlu sürümleriyle)
    fs.writeFileSync(tmp, buf)
    if (fs.existsSync(old)) fs.renameSync(old, bak)
    try { fs.renameSync(tmp, dest); swapped = true } catch (e) { if (fs.existsSync(bak)) fs.renameSync(bak, old); throw e }
    m.versionId = String(ver.id).slice(0, 64); m.version = String(ver.version_number ?? '').slice(0, 40); m.file = f.name; m.needs = reqDeps(ver)
    commit(c, l); fs.rmSync(bak, { force: true })
  } catch (e) {
    Object.assign(m, prev); i.mods.splice(nBefore) // bu işlemin eklediği bağımlılık kayıtları geri alınır
    if (swapped) { fs.rmSync(dest, { force: true }); if (fs.existsSync(bak)) fs.renameSync(bak, old) }
    fs.rmSync(tmp, { force: true }); w.files.forEach(x => fs.rmSync(x, { force: true })); throw e
  }
  return { instance: i, installedDeps: w.titles, from: prev.version, to: m.version }
})
export const updateMod = (c: Ctx, instId: string, pid: string) => changeVersion(c, instId, pid)
// v0.1.9 öncesi kayıtlarda zorunlu bağımlılık bilgisi yok: proje/sürüm kimliklerinden Modrinth'ten doğrulanarak tek seferde tamamlanır (yanlış eşleştirme yok; alınamayan "bilinmiyor" kalır)
export const backfillNeeds = (c: Ctx, instId: string) => lock(async () => {
  const { l, i } = get(c, instId), todo = i.mods.filter(m => m.needs === undefined && !m.projectId.startsWith('file-') && ID.test(m.versionId)).slice(0, 100)
  let filled = 0, failed = 0
  for (let k = 0; k < todo.length; k += 50) {
    const chunk = todo.slice(k, k + 50)
    try {
      const vs = await c.api.getJson('/versions', { ids: JSON.stringify(chunk.map(m => m.versionId)) }), by = new Map<string, any>((Array.isArray(vs) ? vs : []).map((v: any) => [String(v.id), v]))
      for (const m of chunk) { const v = by.get(m.versionId); if (v && v.project_id === m.projectId) { m.needs = reqDeps(v); filled++ } else failed++ }
    } catch { failed += chunk.length }
  }
  if (filled) commit(c, l)
  return { instance: i, filled, failed, unknown: i.mods.filter(m => m.needs === undefined && !m.projectId.startsWith('file-')).length }
})

// ---- Mod paketleri (.mrpack): kurulum, güncelleme, paket modlarını tanıma ----
const hasPack = (v: any) => !!v?.files?.some((f: any) => /\.mrpack$/i.test(f.filename))
const clientOk = (f: any) => f?.env?.client !== 'unsupported'
const packMod = (f: any, nm: string): ModRec | null => /^mods\/[^/]+\.jar$/i.test(String(f.path)) && FILE.test(nm)
  ? { projectId: 'file-' + String(f.hashes?.sha1 ?? crypto.randomUUID()).replace(/[^\w]/g, '').slice(0, 12), versionId: '', title: nm.replace(/\.jar$/i, ''), version: '', file: nm, icon: null, enabled: true, dep: false, pack: true } : null
async function fetchMrpack(c: Ctx, ver: any) {
  const pf = ver?.files?.find((f: any) => /\.mrpack$/i.test(f.filename))
  if (!pf || !isAllowedUrl(pf.url)) throw new Error('Bu mod paketinin .mrpack dosyası bulunamadı')
  const zbuf = await c.api.getBytes(pf.url, Number.isFinite(pf.size) ? pf.size : undefined); verifyHash(zbuf, pf.hashes)
  const entries = readZip(zbuf), idx = entries.find(e => e.name === 'modrinth.index.json')
  if (!idx) throw new Error('Paket dizin dosyası (modrinth.index.json) yok')
  const j = JSON.parse(idx.read().toString('utf8'))
  if (j.formatVersion !== 1 || j.game !== 'minecraft' || !Array.isArray(j.files) || j.files.length > 2000) throw new Error('Desteklenmeyen mod paketi biçimi')
  const d = j.dependencies ?? {}, mc = String(d.minecraft ?? '')
  if (!MC.test(mc)) throw new Error('Paket Minecraft sürümünü belirtmiyor')
  const loader = d['fabric-loader'] ? 'fabric' : d['quilt-loader'] ? 'quilt' : d.neoforge ? 'neoforge' : d.forge ? 'forge' : 'vanilla'
  return { j, entries, mc, loader, files: j.files.filter(clientOk) as any[] }
}
async function fetchPackFiles(c: Ctx, files: any[], root: string, each?: (f: any, name: string) => void) {
  let k = 0
  await Promise.all(Array.from({ length: 6 }, async () => { while (k < files.length) {
    const f = files[k++], url = (f.downloads ?? []).find((u: unknown) => isAllowedUrl(u))
    if (!url || typeof f.path !== 'string') throw new Error('Pakette güvenli indirme adresi olmayan dosya var')
    const dest = safeJoin(root, f.path), buf = await c.api.getBytes(url, Number.isFinite(f.fileSize) ? f.fileSize : undefined); verifyHash(buf, f.hashes)
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, buf); each?.(f, path.basename(f.path))
  } }))
}
function writeOverrides(entries: ZipEntry[], dir: string, keepExisting: boolean) {
  for (const pre of ['overrides/', 'client-overrides/']) for (const e of entries) {
    if (e.dir || !e.name.startsWith(pre)) continue
    const dest = safeJoin(dir, e.name.slice(pre.length)); if (keepExisting && fs.existsSync(dest)) continue
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, e.read())
  }
}
// Paket modlarının (yalnızca dosya adı bilinen) Modrinth'teki karşılıklarını dosya özetiyle bulur: ad, simge ve güncelleme denetimi için
async function enrich(c: Ctx, i: Instance): Promise<boolean> {
  if (!c.api.postJson) return false
  const dir = modsDir(c, i), by = new Map<string, ModRec>()
  for (const m of i.mods.filter(x => x.projectId.startsWith('file-'))) {
    try { const f = path.join(dir, m.file), p = fs.existsSync(f) ? f : f + '.disabled'; by.set(crypto.createHash('sha1').update(await fs.promises.readFile(p)).digest('hex'), m) } catch { /* okunamadı */ }
  }
  if (!by.size) return false
  const found = await c.api.postJson('/version_files', { hashes: [...by.keys()], algorithm: 'sha1' }), ids = new Set<string>()
  for (const [h, m] of by) {
    const v = found?.[h], pid = String(v?.project_id ?? '')
    if (!ID.test(pid) || i.mods.some(x => x !== m && x.projectId === pid)) continue
    m.projectId = pid; m.versionId = String(v.id ?? '').slice(0, 64); m.version = String(v.version_number ?? '').slice(0, 40); ids.add(pid)
  }
  if (ids.size) { try { for (const p of await c.api.getJson('/projects', { ids: JSON.stringify([...ids]) })) for (const m of i.mods) if (m.projectId === p.id) { m.title = String(p.title ?? m.title).slice(0, 80); m.icon = img(p.icon_url) } } catch { /* adlar alınamadı */ } }
  return ids.size > 0
}
export const identifyMods = (c: Ctx, instId: string) => lock(async () => { const { l, i } = get(c, instId); if (await enrich(c, i)) commit(c, l); return { instance: i } })

async function installPackInner(c: Ctx, pid: string, versionId?: string, opts: { forMc?: string; name?: string } = {}) {
  if (!ID.test(pid)) throw new Error('Geçersiz proje kimliği')
  const vers: any[] = await c.api.getJson(`/project/${pid}/version`)
  const cand = vers.filter(hasPack), ver = versionId ? cand.find(v => v.id === versionId) : pickVersion(cand)
  if (versionId && !ver) throw new Error('Seçilen paket sürümü bulunamadı')
  const { j, entries, mc, loader, files } = await fetchMrpack(c, ver)
  const l = loadAll(c); if (l.length >= 50) throw new Error('En fazla 50 profil oluşturulabilir')
  const pj = await c.api.getJson('/project/' + pid).catch(() => null) // ikon ve ad için; alınamazsa paket yine kurulur
  const inst: Instance = { id: crypto.randomUUID(), name: String(j.name ?? pj?.title ?? 'Mod paketi').trim().slice(0, 40) || 'Mod paketi', mc, loader, mods: [], icon: img(pj?.icon_url), pack: { projectId: pid, versionId: String(ver.id).slice(0, 64) } }
  if (opts.forMc) inst.forMc = opts.forMc
  if (opts.name) inst.name = opts.name.slice(0, 40)
  const dir = instDir(c, inst.id); fs.mkdirSync(dir, { recursive: true })
  try {
    await fetchPackFiles(c, files, dir, (f, nm) => { const r = packMod(f, nm); if (r) inst.mods.push(r) })
    inst.packFiles = files.map(f => String(f.path)).slice(0, 3000)
    writeOverrides(entries, dir, false)
    l.push(inst); commit(c, l)
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e }
  try { if (await enrich(c, inst)) commit(c, l) } catch { /* tanıma isteğe bağlı */ }
  return { instance: inst }
}
export const installModpack = (c: Ctx, pid: string, versionId?: string) => lock(() => installPackInner(c, pid, versionId))

const compact = (v: any) => ({ id: String(v.id), number: String(v.version_number ?? '').slice(0, 40), type: ['release', 'beta', 'alpha'].includes(v.version_type) ? v.version_type : 'release', date: String(v.date_published ?? '').slice(0, 10), mc: (Array.isArray(v.game_versions) ? v.game_versions : []).slice(0, 6).map(String), loaders: (Array.isArray(v.loaders) ? v.loaders : []).filter((x: string) => LOADERS.includes(x)) })
// Paketten oluşturulmuş profil için aynı Minecraft sürümü ve yükleyiciyle daha yeni paket sürümü var mı?
export async function packCheck(c: Ctx, instId: string) {
  const { i } = get(c, instId); if (!i.pack) throw new Error('Bu profil bir mod paketinden oluşturulmamış')
  const vers: any[] = await c.api.getJson(`/project/${i.pack.projectId}/version`, { loaders: JSON.stringify([i.loader]), game_versions: JSON.stringify([i.mc]) })
  const cand = vers.filter(hasPack), latest = pickVersion(cand), cur = cand.find(v => v.id === i.pack!.versionId)
  return { current: { id: i.pack.versionId, number: cur ? compact(cur).number : '' }, latest: latest && latest.id !== i.pack.versionId ? compact(latest) : null, versions: cand.slice(0, 40).map(compact) }
}
// Paket güncellemesi: yeni dosyalar önce geçici klasöre indirilip doğrulanır (hata olursa hiçbir şey değişmez); eski paket dosyaları kaldırılır,
// kullanıcının eklediği modlar, dünyalar ve mevcut ayar dosyaları korunur (ayarlar üzerine yazılmaz).
export const updatePack = (c: Ctx, instId: string, versionId?: string) => lock(async () => {
  const { l, i } = get(c, instId); if (!i.pack) throw new Error('Bu profil bir mod paketinden oluşturulmamış')
  const vers: any[] = await c.api.getJson(`/project/${i.pack.projectId}/version`, { loaders: JSON.stringify([i.loader]), game_versions: JSON.stringify([i.mc]) })
  const cand = vers.filter(hasPack), ver = versionId ? cand.find(v => v.id === versionId) : pickVersion(cand)
  if (!ver) throw new Error('Bu profilin Minecraft sürümü ve yükleyicisi için paket sürümü bulunamadı')
  if (ver.id === i.pack.versionId) return { instance: i, updated: false }
  const { entries, mc, loader, files } = await fetchMrpack(c, ver)
  if (mc !== i.mc || loader !== i.loader) throw new Error('Bu paket sürümü farklı bir Minecraft sürümü veya yükleyici gerektiriyor; yeni profil olarak kur')
  const dir = instDir(c, i.id), stage = path.join(dir, '.tc-update'), newMods: ModRec[] = []
  fs.rmSync(stage, { recursive: true, force: true })
  try {
    await fetchPackFiles(c, files, stage, (f, nm) => { const r = packMod(f, nm); if (r) newMods.push(r) })
    const newPaths = new Set<string>(files.map(f => String(f.path)))
    for (const rel of i.packFiles ?? i.mods.filter(m => m.pack).map(m => 'mods/' + m.file)) { if (newPaths.has(rel)) continue; const p = safeJoin(dir, rel); fs.rmSync(p, { force: true }); fs.rmSync(p + '.disabled', { force: true }) }
    i.mods = i.mods.filter(m => !(m.pack && !newPaths.has('mods/' + m.file)))
    for (const f of files) { const dst = safeJoin(dir, String(f.path)); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.rmSync(dst + '.disabled', { force: true }); fs.renameSync(safeJoin(stage, String(f.path)), dst) }
    for (const r of newMods) if (!i.mods.some(m => m.file === r.file)) i.mods.push(r)
    writeOverrides(entries, dir, true)
    i.packFiles = [...newPaths].slice(0, 3000); i.pack = { projectId: i.pack.projectId, versionId: String(ver.id).slice(0, 64) }
    commit(c, l)
  } finally { fs.rmSync(stage, { recursive: true, force: true }) }
  try { if (await enrich(c, i)) commit(c, l) } catch { /* tanıma isteğe bağlı */ }
  return { instance: i, updated: true }
})

// Sürüm seçici için liste: modda profile uyumlu sürümler, pakette .mrpack içeren tüm sürümler (yeniden eskiye)
export async function listVersions(c: Ctx, kind: 'mod' | 'pack', pid: string, instId?: string) {
  if (!ID.test(pid)) throw new Error('Geçersiz proje kimliği')
  const list: any[] = kind === 'pack' ? (await c.api.getJson(`/project/${pid}/version`)).filter(hasPack) : await versionsFor(c, get(c, instId ?? '').i, pid)
  return { versions: list.slice(0, 60).map(compact), recommended: pickVersion(list)?.id ? String(pickVersion(list).id) : null }
}
