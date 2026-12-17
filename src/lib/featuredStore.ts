import { useEffect, useState } from 'react'

// Ana sayfa "Öne çıkanlar": liste ve görseller diskte kalıcıdır; açılışta önce kayıtlı kopya (ağ yok), sonra arka planda güncel veri gösterilir.
interface Store { hits: ModHit[]; imgs: Record<string, string>; tr: Record<string, string> }
let cache: Store = { hits: [], imgs: {}, tr: {} }
export function useFeatured(enabled = true): Store {
  const [st, setSt] = useState<Store>(cache)
  useEffect(() => {
    const t = window.tank; if (!t || !enabled) return
    let alive = true; const set = (n: Store) => { cache = n; if (alive) setSt(n) }
    const apply = async (hits: ModHit[]) => {
      set({ ...cache, hits })
      const urls = hits.flatMap(h => [h.icon, h.cover].filter((u): u is string => !!u))
      const c = await t.img.get(urls, false); if (c.ok && Object.keys(c.map).length) set({ ...cache, imgs: { ...cache.imgs, ...c.map } }) // önbellekten anında
      const miss = urls.filter(u => !cache.imgs[u]); if (miss.length) { const f = await t.img.get(miss, true); if (f.ok && Object.keys(f.map).length) set({ ...cache, imgs: { ...cache.imgs, ...f.map } }) }
      const need = hits.map(h => h.desc).filter(d => d && !cache.tr[d]); if (need.length) { const r = await t.tr.many(need); if (r.ok) set({ ...cache, tr: { ...cache.tr, ...r.map } }) }
    }
    t.featured.get().then(r => { if (r.ok && r.hits.length) void apply(r.hits) })
    const off = t.featured.onUpdate(p => { void apply(p.hits) })
    return () => { alive = false; off() }
  }, [enabled])
  return st
}
