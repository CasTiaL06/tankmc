// Başlatma hedefi: seçili profil ile alt çubuk/ana sayfa her zaman aynı kaynaktan okunur.
export type Mode = 'profile' | 'ver'
export interface Resolved { kind: 'profile' | 'vanilla'; inst?: Inst; mc: string; loader: string; label: string }
export function resolveTarget(insts: Inst[] | null, selId: string | null | undefined, mode: Mode, vanillaVer: string): Resolved {
  const inst = mode === 'profile' ? (insts?.find(i => i.id === selId) ?? insts?.[0]) : undefined
  if (inst) return { kind: 'profile', inst, mc: inst.mc, loader: inst.loader, label: inst.name }
  return { kind: 'vanilla', mc: vanillaVer, loader: 'vanilla', label: 'Vanilla' }
}
export type Ready = 'ready' | 'download' | 'unknown'
// Kurulu sürüm klasörlerinden hazır olup olmadığını (yanlış "hazır" göstermeden) çıkarır
export function isReady(ids: string[] | null, mc: string, loader: string): Ready {
  if (!ids || !mc) return 'unknown'
  const has = ids.includes(mc), esc = mc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (loader === 'vanilla') return has ? 'ready' : 'download'
  if (!has) return 'download'
  if (loader === 'fabric') return ids.some(x => new RegExp(`^fabric-loader-[\\w.\\-]+-${esc}$`).test(x)) ? 'ready' : 'download'
  if (loader === 'quilt') return ids.some(x => new RegExp(`^quilt-loader-[\\w.\\-]+-${esc}$`).test(x)) ? 'ready' : 'download'
  if (loader === 'forge') return ids.some(x => new RegExp(`^${esc}-forge-`).test(x)) ? 'ready' : 'download'
  return 'unknown' // NeoForge klasör adı Minecraft sürümünü içermez; ilk başlatmada denetlenir
}
