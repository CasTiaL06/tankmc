import { useEffect, useState } from 'react'
import type { Game } from './useGame'
import type { Profiles } from './useProfiles'

const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
export interface Target { fo: boolean; setFo(v: boolean): void; info: FoInfo | null; supported: boolean; useFo: boolean; label: string; preparing: boolean; play(): Promise<void> }
// Seçilen Minecraft sürümü için ne açılacağı: Fabulously Optimized açıksa o sürümün paketi (yoksa otomatik kurulur), değilse Vanilla
export function useTarget(g: Game, p: Profiles, toast: (m: string) => void): Target {
  const [fo, setFoS] = useState(ls('tc.fo') !== '0'), [info, setInfo] = useState<FoInfo | null>(null), [prep, setPrep] = useState(false)
  useEffect(() => { window.tank?.fo.info().then(r => { if (r.ok) setInfo(r.info) }) }, [])
  const local = p.insts?.find(i => i.forMc === g.ver)
  const supported = !!info && info.versions.includes(g.ver), useFo = fo && (supported || !!local)
  const launch = (i: Inst) => g.play(undefined, { version: i.mc, profileId: i.id, name: i.name })
  return {
    fo, info, supported, useFo, preparing: prep,
    label: useFo ? `Fabulously Optimized ${g.ver}` : `Minecraft ${g.ver}`.trim(),
    setFo: v => { setFoS(v); try { localStorage.setItem('tc.fo', v ? '1' : '0') } catch { /* yok say */ } },
    play: async () => {
      if (!fo) return g.play()
      if (local) return launch(local) // kurulu paket: internet gerekmez
      if (info && !supported) { toast(`Bu sürüm için Fabulously Optimized yok; Vanilla başlatılıyor.`); return g.play() }
      if (!window.tank) return g.play()
      setPrep(true); const r = await window.tank.fo.ensure(g.ver); setPrep(false)
      if (!r.ok) return toast(r.error)
      p.setInsts(l => [...(l ?? []).filter(x => x.id !== r.instance.id), r.instance])
      if (r.instance.mc !== g.ver) toast(`Bu paket sürümü Minecraft ${r.instance.mc} ile geliyor; onunla başlatılıyor.`)
      return launch(r.instance)
    },
  }
}
