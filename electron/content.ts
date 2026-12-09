import fs from 'fs'
import path from 'path'
import { isAllowedUrl, pickVersion, verifyHash } from './modrinth'
import { safeJoin } from './launchargs'
import { ID, commit, get, instDir, lock } from './modinstall'
import type { CKind, Ctx, ContentRec, Instance } from './modinstall'

// Shader paketleri, kaynak paketleri ve veri paketleri: seçilen profile (veri paketleri seçilen dünyaya) kurulur
const DIR: Record<CKind, string> = { shader: 'shaderpacks', resourcepack: 'resourcepacks', datapack: 'datapacks' }
const ZIPNAME = /^[\w.+() \[\]'-]{1,150}\.zip$/, BADW = /[\\/:*?"<>|\u0000-\u001f]/
const okWorld = (w: unknown): w is string => typeof w === 'string' && !BADW.test(w) && w.length >= 1 && w.length <= 64 && w !== '.' && w !== '..'
const img = (u: unknown) => (typeof u === 'string' && u.startsWith('https://cdn.modrinth.com/') ? u : null)

export function listWorlds(c: Ctx, instId: string): string[] {
  const { i } = get(c, instId)
  try { return fs.readdirSync(path.join(instDir(c, i.id), 'saves'), { withFileTypes: true }).filter(e => e.isDirectory() && okWorld(e.name)).map(e => e.name).sort() } catch { return [] }
}
const versionsOf = (c: Ctx, i: Instance, pid: string): Promise<any[]> => c.api.getJson(`/project/${pid}/version`, { game_versions: JSON.stringify([i.mc]) })
function zipFile(ver: any) {
  const f = (ver.files ?? []).find((x: any) => x.primary) ?? ver.files?.[0]
  if (!f || !isAllowedUrl(f.url)) throw new Error('Güvenli indirme adresi bulunamadı')
  const name = String(f.filename).replace(/[^\w.+() \[\]'-]/g, '_')
  if (!ZIPNAME.test(name)) throw new Error('Desteklenmeyen dosya türü: ' + f.filename)
  return { url: f.url as string, name, hashes: f.hashes, size: Number.isFinite(f.size) ? (f.size as number) : undefined }
}
const destDir = (c: Ctx, i: Instance, kind: CKind, world?: string) => kind === 'datapack' ? path.join(instDir(c, i.id), 'saves', world!, 'datapacks') : path.join(instDir(c, i.id), DIR[kind])
// Uyumluluk uyarıları (kurulum engellenmez, kullanıcı bilgilendirilir)
export function warnings(i: Instance, kind: CKind): string[] {
  if (kind === 'shader') {
    if (i.loader === 'vanilla') return ['Vanilla profilde shader paketleri OptiFine gerektirir; TankClient OptiFine kurmaz. Fabric, Quilt veya NeoForge profilinde Iris ile kullanabilirsin.']
    if (!i.mods.some(m => /iris|oculus|optifine/i.test(m.title))) return ['Bu profilde shader desteği (Iris/Oculus) görünmüyor; shader paketi yüklenmeyebilir. Mod Kütüphanesi’nden Iris’i (Forge’da Oculus’u) kur.']
  }
  if (kind === 'resourcepack') return ['Kaynak paketini oyunda Seçenekler → Kaynak Paketleri bölümünden etkinleştir.']
  if (kind === 'datapack') return ['Veri paketi dünyayı açınca yüklenir; çalıştığını oyunda /datapack list ile doğrula.']
  return []
}
const same = (r: ContentRec, kind: CKind, pid: string, world?: string) => r.kind === kind && r.projectId === pid && r.world === world

export const installContent = (c: Ctx, instId: string, kind: CKind, pid: string, versionId?: string, world?: string) => lock(async () => {
  if (!DIR[kind]) throw new Error('Geçersiz içerik türü')
  if (!ID.test(pid)) throw new Error('Geçersiz proje kimliği')
  const { l, i } = get(c, instId)
  if (kind === 'datapack') { if (!okWorld(world) || !fs.existsSync(path.join(instDir(c, i.id), 'saves', world))) throw new Error('Veri paketi için geçerli bir dünya seç') } else world = undefined
  if ((i.content ?? []).some(r => same(r, kind, pid, world))) throw new Error('Bu içerik bu profilde zaten kurulu; önce kaldır veya güncelle')
  if ((i.content ?? []).length >= 500) throw new Error('Profil içerik sınırına ulaştı (500)')
  let ver: any
  if (versionId) {
    if (!ID.test(versionId)) throw new Error('Geçersiz sürüm kimliği')
    ver = await c.api.getJson('/version/' + versionId)
    if (ver?.project_id !== pid || !ver.game_versions?.includes(i.mc) || !ver.files?.length) throw new Error('Seçilen sürüm bu profille uyumlu değil')
  } else ver = pickVersion(await versionsOf(c, i, pid))
  if (!ver) throw new Error(`Bu içerik Minecraft ${i.mc} ile uyumlu değil`)
  const f = zipFile(ver), dir = destDir(c, i, kind, world), dest = safeJoin(dir, f.name)
  if (fs.existsSync(dest)) throw new Error('Aynı adlı bir dosya zaten var: ' + f.name)
  const p = await c.api.getJson('/project/' + pid).catch(() => null)
  const buf = await c.api.getBytes(f.url, f.size); verifyHash(buf, f.hashes)
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dest, buf)
  ;(i.content ??= []).push({ kind, projectId: pid, versionId: String(ver.id).slice(0, 64), title: String(p?.title ?? f.name).slice(0, 80), version: String(ver.version_number ?? '').slice(0, 40), file: f.name, icon: img(p?.icon_url), world })
  commit(c, l)
  return { instance: i, warnings: warnings(i, kind) }
})
export const removeContent = (c: Ctx, instId: string, kind: CKind, pid: string, world?: string) => lock(async () => {
  const { l, i } = get(c, instId), r = (i.content ?? []).find(x => same(x, kind, pid, world || undefined))
  if (!r) throw new Error('İçerik bu profilde kurulu değil')
  fs.rmSync(safeJoin(destDir(c, i, kind, r.world), r.file), { force: true })
  i.content = i.content!.filter(x => x !== r); if (!i.content.length) i.content = undefined
  commit(c, l); return { instance: i }
})
export const checkContentUpdates = (c: Ctx, instId: string) => lock(async () => {
  const { i } = get(c, instId), updates: { kind: CKind; projectId: string; world?: string; from: string; to: string }[] = []
  let failed = 0
  for (const r of (i.content ?? []).slice(0, 100)) {
    try { const v = pickVersion(await versionsOf(c, i, r.projectId)); if (v && v.id !== r.versionId) updates.push({ kind: r.kind, projectId: r.projectId, world: r.world, from: r.version, to: String(v.version_number) }) } catch { failed++ }
  }
  return { updates, failed }
})
export const updateContent = (c: Ctx, instId: string, kind: CKind, pid: string, world?: string) => lock(async () => {
  const { l, i } = get(c, instId), r = (i.content ?? []).find(x => same(x, kind, pid, world || undefined))
  if (!r) throw new Error('İçerik bu profilde kurulu değil')
  const ver = pickVersion(await versionsOf(c, i, pid)); if (!ver) throw new Error('Uyumlu sürüm bulunamadı')
  const f = zipFile(ver), dir = destDir(c, i, kind, r.world), dest = safeJoin(dir, f.name)
  if (f.name !== r.file && fs.existsSync(dest)) throw new Error('Aynı adlı başka bir dosya var')
  const buf = await c.api.getBytes(f.url, f.size); verifyHash(buf, f.hashes)
  fs.writeFileSync(dest, buf); if (f.name !== r.file) fs.rmSync(safeJoin(dir, r.file), { force: true })
  r.versionId = String(ver.id).slice(0, 64); r.version = String(ver.version_number ?? '').slice(0, 40); r.file = f.name; commit(c, l)
  return { instance: i }
})
