// Mod yükleyicilerinin gerçekten desteklediği Minecraft sürümleri ve her sürüm için yükleyici sürümleri (resmî meta servisleri)
export type LK = 'fabric' | 'quilt' | 'forge' | 'neoforge'
export interface IOJ { getJson(u: string): Promise<any>; getText(u: string): Promise<string> }
export interface LV { id: string; tag: string }
const MCID = /^\d+\.\d+(\.\d+)?$|^[\w.\-]{1,40}$/
const U = {
  fabricGames: 'https://meta.fabricmc.net/v2/versions/game', quiltGames: 'https://meta.quiltmc.org/v3/versions/game',
  fabricLoader: (mc: string) => `https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mc)}`, quiltLoader: (mc: string) => `https://meta.quiltmc.org/v3/versions/loader/${encodeURIComponent(mc)}`,
  promos: 'https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json',
  forgeMeta: 'https://maven.minecraftforge.net/net/minecraftforge/forge/maven-metadata.xml', neoMeta: 'https://maven.neoforged.net/releases/net/neoforged/neoforge/maven-metadata.xml',
}
export const FORGE_META = U.forgeMeta, NEO_META = U.neoMeta
const versionsOf = (xml: string) => [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map(m => m[1])
const seg = (v: string) => v.split(/[.-]/).map(x => (/^\d+$/.test(x) ? +x : 0))
const desc = (a: string, b: string) => { const x = seg(a), y = seg(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] ?? 0) - (x[i] ?? 0); if (d) return d } return 0 }
// NeoForge sürümü Minecraft sürümüne bağlıdır: 21.1.x → 1.21.1, 21.0.x → 1.21 (1.20.2 ve sonrası)
export const neoToMc = (v: string): string | null => {
  const m = /^(\d+)\.(\d+)\.(\d+)(-beta)?$/.exec(v); if (!m) return null
  const a = +m[1], b = +m[2]; if (a < 20 || (a === 20 && b < 2) || a > 25) return null
  return b === 0 ? `1.${a}` : `1.${a}.${b}`
}
export function forgeList(xml: string, mc: string): string[] { return versionsOf(xml).filter(v => v.startsWith(mc + '-')).map(v => v.slice(mc.length + 1)).filter(v => /^[\w.\-]+$/.test(v)).sort(desc) }
export function neoList(xml: string, mc: string): string[] { return versionsOf(xml).filter(v => neoToMc(v) === mc).sort(desc) }

export async function supportedGames(kind: LK, io: IOJ): Promise<string[]> {
  if (kind === 'fabric' || kind === 'quilt') return ((await io.getJson(kind === 'fabric' ? U.fabricGames : U.quiltGames)) as any[]).map(x => String(x?.version)).filter(v => v !== 'undefined' && MCID.test(v))
  if (kind === 'forge') {
    const keys = Object.keys((await io.getJson(U.promos))?.promos ?? {}), out = new Set<string>()
    for (const k of keys) { const m = /^(1\.(\d+)(?:\.\d+)?)-(latest|recommended)$/.exec(k); if (m && +m[2] >= 13) out.add(m[1]) }
    return [...out].sort(desc)
  }
  return [...new Set(versionsOf(await io.getText(U.neoMeta)).map(neoToMc).filter((v): v is string => !!v))].sort(desc)
}
export async function loaderVersions(kind: LK, mc: string, io: IOJ): Promise<LV[]> {
  if (!MCID.test(mc)) throw new Error('Geçersiz Minecraft sürümü')
  if (kind === 'fabric' || kind === 'quilt') {
    const r = await io.getJson((kind === 'fabric' ? U.fabricLoader : U.quiltLoader)(mc))
    return (Array.isArray(r) ? r : []).map(e => e?.loader).filter(l => l && typeof l.version === 'string' && /^[\w.\-+]+$/.test(l.version))
      .map(l => ({ id: l.version as string, tag: kind === 'fabric' ? (l.stable ? 'kararlı' : 'beta') : (/alpha|beta|pre|rc/i.test(l.version) ? 'beta' : 'kararlı') }))
  }
  if (kind === 'forge') {
    const pr = (await io.getJson(U.promos))?.promos ?? {}, list = forgeList(await io.getText(U.forgeMeta), mc)
    return list.map(id => ({ id, tag: pr[`${mc}-recommended`] === id ? 'önerilen' : pr[`${mc}-latest`] === id ? 'son' : '' }))
  }
  return neoList(await io.getText(U.neoMeta), mc).map(id => ({ id, tag: id.endsWith('-beta') ? 'beta' : 'kararlı' }))
}
