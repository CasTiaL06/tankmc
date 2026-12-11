import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Ic, place } from './ui'
import type { Pos } from './ui'
import { VK_TR } from '../lib/labels'
import { getFavs, getRecents, pushRecent, toggleFav } from '../lib/vprefs'

const KIND_IC: Record<VKind, string> = { release: 'check', snapshot: 'flask', pre: 'tag', rc: 'bolt', old: 'clock' }
const KINDS: ('all' | VKind)[] = ['all', 'release', 'snapshot', 'pre', 'rc', 'old']
const ROW = 40
type Row = { k: 'h'; label: string } | { k: 'v'; v: GameVer; key: string }
const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const fmtDate = (t: string) => { const d = new Date(t); return Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '' }

// Gelişmiş Minecraft sürüm seçici: arama, tür süzgeci, favoriler, son kullanılanlar, kurulu göstergesi, yükleyiciye uyumlu liste (ortak bileşen)
export default function VersionPicker({ all, value, onChange, allowed, disabled, loaderName, notes }: { all: GameVer[]; value: string; onChange: (v: string) => void; allowed?: Set<string> | null; disabled?: boolean; loaderName?: string; notes?: Record<string, string> }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [kind, setKind] = useState<string>(ls('tc.vk') ?? 'release'), [hi, setHi] = useState(0), [pos, setPos] = useState<Pos | null>(null), [st, setSt] = useState(0)
  const [favs, setFavs] = useState<string[]>([]), [recents, setRecents] = useState<string[]>([]), [inst, setInst] = useState<Set<string>>(new Set())
  const btn = useRef<HTMLButtonElement | null>(null), pop = useRef<HTMLDivElement | null>(null), list = useRef<HTMLDivElement | null>(null)
  const byId = useMemo(() => new Map(all.map(v => [v.id, v])), [all])
  const latest = useMemo(() => all.find(v => v.kind === 'release')?.id, [all]), newest = all[0]?.id
  const ok = (v: GameVer) => !allowed || allowed.has(v.id)
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [], ql = q.trim().toLowerCase(), match = (v: GameVer) => ok(v) && (!ql || v.id.toLowerCase().includes(ql))
    if (!ql) {
      const f = favs.map(i => byId.get(i)).filter((v): v is GameVer => !!v && ok(v)); if (f.length) { out.push({ k: 'h', label: 'Favoriler' }); f.forEach(v => out.push({ k: 'v', v, key: 'f' + v.id })) }
      const r = recents.map(i => byId.get(i)).filter((v): v is GameVer => !!v && ok(v) && !favs.includes(v.id)); if (r.length) { out.push({ k: 'h', label: 'Son kullanılanlar' }); r.forEach(v => out.push({ k: 'v', v, key: 'r' + v.id })) }
    }
    const rest = all.filter(v => match(v) && (kind === 'all' || v.kind === kind || !!ql))
    out.push({ k: 'h', label: ql ? `Sonuçlar (${rest.length})` : kind === 'all' ? 'Tüm sürümler' : VK_TR[kind as VKind] }); rest.forEach(v => out.push({ k: 'v', v, key: v.id }))
    return out
  }, [all, q, kind, favs, recents, allowed])
  const items = rows.filter((r): r is Extract<Row, { k: 'v' }> => r.k === 'v')
  const close = (focus = true) => { setOpen(false); setQ(''); if (focus) btn.current?.focus() }
  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close(false) }
    document.addEventListener('pointerdown', down, true); window.addEventListener('resize', () => close(false)); return () => document.removeEventListener('pointerdown', down, true)
  }, [open])
  const show = () => {
    if (disabled || !btn.current) return
    setFavs(getFavs()); setRecents(getRecents()); window.tank?.installed().then(r => { if (r.ok) setInst(new Set(r.ids)) })
    const r = btn.current.getBoundingClientRect(); setPos(place(r, Math.max(r.width, 400), 520)); setHi(0); setSt(0); setOpen(true)
  }
  const pick = (v: GameVer) => { pushRecent(v.id); onChange(v.id); close() }
  const ensure = (i: number) => { const l = list.current, r = items[i]; if (!l || !r) return; const top = rows.indexOf(r) * ROW; if (top < l.scrollTop) l.scrollTop = top; else if (top + ROW > l.scrollTop + l.clientHeight) l.scrollTop = top + ROW - l.clientHeight; setSt(l.scrollTop) }
  const move = (d: number) => { if (!items.length) return; const i = (hi + d + items.length) % items.length; setHi(i); ensure(i) }
  const onKey = (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter') { e.preventDefault(); if (items[hi]) pick(items[hi].v) } else if (e.key === 'PageDown') { e.preventDefault(); move(8) } else if (e.key === 'PageUp') { e.preventDefault(); move(-8) } }
  const cur = byId.get(value), first = Math.max(0, Math.floor(st / ROW) - 6), last = Math.min(rows.length, Math.ceil((st + 440) / ROW) + 6)
  const note = value ? notes?.[value] : undefined
  return (<>
    <button type="button" ref={btn} className={'tsel vp' + (open ? ' open' : '')} disabled={disabled} aria-haspopup="listbox" aria-expanded={open} title="Minecraft sürümü seç" onClick={() => (open ? close() : show())}
      onKeyDown={e => { if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show() } }}>
      <span className="tsv">{cur ? <><Ic n={KIND_IC[cur.kind]} size={15} className={'vk ' + cur.kind} /><b>Minecraft {cur.id}</b><small className="mu">{VK_TR[cur.kind]}</small>{loaderName && <small className="mu">· {loaderName}</small>}</> : <i className="tph">Sürüm seç…</i>}</span><Ic n="chev" size={14} className="tcv" />
    </button>
    {open && pos && createPortal(
      <div ref={pop} className={'selpop vpop' + (pos.up ? ' up' : '')} style={{ left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }), maxHeight: Math.min(560, pos.maxH + 120) } as CSSProperties} onKeyDown={onKey}>
        <div className="sq"><Ic n="search" size={14} /><input autoFocus value={q} placeholder="Sürüm ara (örn. 1.21, 24w, pre)…" onChange={e => { setQ(e.target.value); setHi(0) }} aria-label="Sürüm ara" /></div>
        <div className="vkinds" role="tablist">{KINDS.map(k => <button key={k} role="tab" aria-selected={kind === k} className={'vkc' + (kind === k ? ' on' : '')} onClick={() => { setKind(k); setHi(0); try { localStorage.setItem('tc.vk', k) } catch { /* yok say */ } }}>{k === 'all' ? 'Tümü' : VK_TR[k]}</button>)}</div>
        <div ref={list} className="sl vl" role="listbox" onScroll={e => setSt((e.currentTarget as unknown as HTMLElement).scrollTop)} style={{ maxHeight: Math.min(380, pos.maxH + 20) }}>
          {!items.length && <div className="se">{allowed && !allowed.size ? 'Desteklenen sürümler yükleniyor…' : 'Eşleşen sürüm yok'}</div>}
          <div style={{ height: rows.length * ROW, position: 'relative' }}>
            {rows.slice(first, last).map((r, k) => {
              const at = first + k, style = { position: 'absolute', top: at * ROW, left: 0, right: 0, height: ROW } as CSSProperties
              if (r.k === 'h') return <div key={'h' + at} className="sg" style={style}>{r.label}</div>
              const v = r.v, idx = items.indexOf(r), fav = favs.includes(v.id)
              return <div key={r.key} role="option" aria-selected={v.id === value} className={'so vr' + (idx === hi ? ' hi' : '') + (v.id === value ? ' on' : '')} style={style} onMouseMove={() => idx !== hi && setHi(idx)} onClick={() => pick(v)}>
                <Ic n={KIND_IC[v.kind]} size={15} className={'vk ' + v.kind} /><span className="sn"><b>{v.id}</b><small>{fmtDate(v.time)}</small></span>
                {v.id === latest && <i className="bdg lt">En güncel kararlı</i>}{v.id === newest && v.id !== latest && <i className="bdg nw">En yeni</i>}{inst.has(v.id) && <i className="bdg ok">Kurulu</i>}
                <button type="button" className={'fv' + (fav ? ' on' : '')} aria-label={fav ? 'Favoriden çıkar' : 'Favorilere ekle'} onClick={e => { e.stopPropagation(); setFavs(toggleFav(v.id)) }}><Ic n="star" size={14} /></button>
              </div>
            })}
          </div>
        </div>
        <div className="vfoot">{cur ? <><b>{cur.id}</b> · {VK_TR[cur.kind]} · {fmtDate(cur.time)} · {inst.has(cur.id) ? 'Kurulu' : 'İlk başlatmada indirilir'}{note && <p>{note}</p>}</> : 'Bir sürüm seç'}</div>
      </div>, document.body)}
  </>)
}
