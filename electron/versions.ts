export type VKind = 'release' | 'snapshot' | 'pre' | 'rc' | 'old'
export interface GameVer { id: string; kind: VKind; time: string }

// Resmî Mojang manifestindeki türleri Türkçe arayüzün kategorilerine ayırır: Kararlı, Snapshot, Ön sürüm, Sürüm adayı, Eski
export function kindOf(id: string, type: string): VKind {
  if (type === 'release') return 'release'
  if (type === 'old_beta' || type === 'old_alpha') return 'old'
  if (/(^|[-_ ])pre[-_ ]?(release)?[-_ ]?\d*$/i.test(id)) return 'pre'
  if (/(^|[-_ ])rc[-_ ]?\d*$/i.test(id)) return 'rc'
  return 'snapshot'
}
export function mapManifest(m: any): GameVer[] {
  return (Array.isArray(m?.versions) ? m.versions : []).filter((v: any) => v && typeof v.id === 'string' && /^[\w.\- ]{1,60}$/.test(v.id))
    .map((v: any) => ({ id: v.id as string, kind: kindOf(v.id, String(v.type)), time: String(v.releaseTime ?? '').slice(0, 10) }))
}
// Eski sürümlerin (1.7.2 ve öncesi) varlık düzeni: 'virtual' → assets/virtual/legacy, 'resources' → <oyun klasörü>/resources
export function legacyAssetPlan(index: any): { mode: 'virtual' | 'resources' | null; files: [string, string][] } {
  const mode = index?.virtual === true ? 'virtual' : index?.map_to_resources === true ? 'resources' : null
  const files: [string, string][] = []
  if (mode) for (const [name, o] of Object.entries((index?.objects ?? {}) as Record<string, { hash?: string }>)) if (typeof o?.hash === 'string' && /^[0-9a-f]{40}$/.test(o.hash)) files.push([name, o.hash])
  return { mode, files }
}
