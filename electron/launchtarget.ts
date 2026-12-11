import type { Instance } from './modinstall'

// Başlatma hedefi planı: renderer'dan gelen istek ile profil kaydı uyuşmuyorsa HİÇBİR ŞEY başlatılmaz.
export type Plan =
  | { ok: true; version: string; loader: string; loaderVersion?: string; instId?: string; name?: string; ramMb?: number; javaPath?: string }
  | { ok: false; error: string }
const LOADERS = ['vanilla', 'fabric', 'quilt', 'forge', 'neoforge']
export function planTarget(insts: Instance[], req: { profileId?: unknown; version?: unknown }): Plan {
  if (req.profileId != null) {
    if (typeof req.profileId !== 'string') return { ok: false, error: 'Geçersiz profil.' }
    const p = insts.find(x => x.id === req.profileId)
    if (!p) return { ok: false, error: 'Profil bulunamadı.' }
    if (!LOADERS.includes(p.loader)) return { ok: false, error: `${p.loader} ile oyun başlatma desteklenmiyor.` }
    if (req.version != null && req.version !== p.mc) return { ok: false, error: `Başlatma isteği profille (Minecraft ${p.mc}) uyuşmuyor; hiçbir şey başlatılmadı.` }
    return { ok: true, version: p.mc, loader: p.loader, loaderVersion: p.loaderVersion, instId: p.id, name: p.name, ramMb: p.ramMb, javaPath: p.javaPath }
  }
  if (typeof req.version !== 'string' || !/^[\w.\- ]{1,60}$/.test(req.version) || req.version.includes('..')) return { ok: false, error: 'Geçersiz sürüm.' }
  return { ok: true, version: req.version, loader: 'vanilla' }
}
