import { useEffect, useState } from 'react'
import type { Game } from './useGame'
import type { Profiles } from './useProfiles'
import { isReady, resolveTarget } from './target'
import type { Mode, Ready, Resolved } from './target'

const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
export interface Target {
  r: Resolved; mode: Mode; ready: Ready; loading: boolean
  inst: Inst | undefined; label: string; summary: string
  selectProfile(id: string): void; selectVanilla(ver?: string): void; play(address?: string): void
}
// Başlatma hedefi tek yerden belirlenir: seçili profil (varsayılan) veya açıkça seçilmiş Vanilla sürümü.
// Ana sayfa, alt çubuk, sunucular ve profil kartları aynı hedefi gösterir/başlatır.
export function useTarget(g: Game, p: Profiles): Target {
  const [mode, setMode] = useState<Mode>(ls('tc.tmode') === 'ver' ? 'ver' : 'profile'), [ids, setIds] = useState<string[] | null>(null)
  const r = resolveTarget(p.insts, p.selId, mode, g.ver)
  const setM = (m: Mode) => { setMode(m); try { localStorage.setItem('tc.tmode', m) } catch { /* yok say */ } }
  useEffect(() => { if (p.insts?.length && !p.insts.some(i => i.id === p.selId)) p.setSelId(p.insts[0].id) }, [p.insts, p.selId]) // kayıtlı profil silinmişse ilkine geç
  useEffect(() => { if (!g.busy && !g.live) window.tank?.installed().then(x => setIds(x.ok ? x.ids : null)) }, [g.busy, g.live])
  const loading = !!window.tank && (p.insts === null || (r.kind === 'vanilla' && !g.ver))
  const ready = loading ? 'unknown' : isReady(ids, r.mc, r.loader)
  return {
    r, mode, ready, loading, inst: r.inst, label: r.label,
    summary: loading ? 'Yükleniyor…' : `Minecraft ${r.mc} · ${r.kind === 'profile' ? (r.loader === 'vanilla' ? 'Vanilla' : r.loader[0].toUpperCase() + r.loader.slice(1) + (r.inst?.loaderVersion ? ' ' + r.inst.loaderVersion : '')) : 'Vanilla'}`,
    selectProfile: id => { p.setSelId(id); setM('profile') },
    selectVanilla: v => { if (v) g.setVer(v); setM('ver') },
    play: address => { if (r.inst) void g.play(address, { version: r.inst.mc, profileId: r.inst.id, name: r.inst.name }); else void g.play(address) },
  }
}
