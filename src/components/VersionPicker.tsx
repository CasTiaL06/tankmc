import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Ic, MoreMenu, place, confirmDialog } from './ui'
import type { Pos } from './ui'
import { VK_TR } from '../lib/labels'
import { fmtBytes } from '../lib/fmt'
import { clearRecents, getFavs, getRecents, pushRecent, removeRecent, toggleFav } from '../lib/vprefs'

const KIND_IC: Record<VKind, string> = { release: 'check', snapshot: 'flask', pre: 'tag', rc: 'bolt', old: 'clock' }
const KINDS: ('all' | 'installed' | VKind)[] = ['all', 'installed', 'release', 'snapshot', 'pre', 'rc', 'old']
const ROW = 40
type Row = { k: 'h'; label: string; action?: { label: string; run: () => void } } | { k: 'v'; v: GameVer; key: string; recent?: boolean } | { k: 'i'; e: InstalledVer; key: string }
const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const fmtDate = (t: string) => { const d = new Date(t); return Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '' }
const LNAME: Record<string, string> = { fabric: 'Fabric', quilt: 'Quilt', forge: 'Forge', neoforge: 'NeoForge' }

// Gelişmiş Minecraft sürüm seçici: arama, tür süzgeci, favoriler, son kullanılanlar (kaldırılabilir), kurulu sürümler (boyut, kullanan profiller, güvenli kaldırma)
export default function VersionPicker({ all, value, onChange, allowed, disabled, loaderName, notes }: { all: GameVer[]; value: string; onChange: (v: string) => void; allowed?: Set<string> | null; disabled?: boolean; loaderName?: string; notes?: Record<string, string> }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [kind, setKind] = useState<string>(ls('tc.vk') ?? 'release'), [hi, setHi] = useState(0), [pos, setPos] = useState<Pos | null>(null), [st, setSt] = useState(0)
  const [favs, setFavs] = useState<string[]>([]), [recents, setRecents] = useState<string[]>([]), [info, setInfo] = useState<InstalledVer[] | null>(null)
  const btn = useRef<HTMLButtonElement | null>(null), pop = useRef<HTMLDivElement | null>(null), list = useRef<HTMLDivElement | null>(null)
  const byId = useMemo(() => new Map(all.map(v => [v.id, v])), [all])
  const iv = useMemo(() => new Map((info ?? []).map(e => [e.id, e])), [info])
  const latest = useMemo(() => all.find(v => v.kind === 'release')?.id, [all]), newest = all[0]?.id
  const ok = (v: GameVer) => !allowed || allowed.has(v.id)
  const loadInfo = () => window.tank?.vers.info().then(r => { if (r.ok) setInfo(r.list) })
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [], ql = q.trim().toLowerCase(), match = (v: GameVer) => ok(v) && (!ql || v.id.toLowerCase().includes(ql))
    if (kind === 'installed') {
      const l = (info ?? []).filter(e => !ql || e.id.toLowerCase().includes(ql)).sort((a, b) => b.size - a.size)
      if (info === null || !l.length) return out // boş durumda tek bir mesaj gösterilir (başlık tekrarı yok)
      out.push({ k: 'h', label: `Kurulu sürümler (${l.length})` }); for (const e of l) { const g = byId.get(e.id); if (e.kind === 'vanilla' && g) out.push({ k: 'v', v: g, key: 'i' + e.id }); else out.push({ k: 'i', e, key: 'i' + e.id }) }
      return out
    }
    if (!ql) {
      const f = favs.map(i => byId.get(i)).filter((v): v is GameVer => !!v && ok(v)); if (f.length) { out.push({ k: 'h', label: 'Favoriler' }); f.forEach(v => out.push({ k: 'v', v, key: 'f' + v.id })) }
      const r = recents.map(i => byId.get(i)).filter((v): v is GameVer => !!v && ok(v) && !favs.includes(v.id)); if (r.length) { out.push({ k: 'h', label: 'Son kullanılanlar', action: { label: 'Temizle', run: () => { clearRecents(); setRecents([]) } } }); r.forEach(v => out.push({ k: 'v', v, key: 'r' + v.id, recent: true })) }
    }
    const rest = all.filter(v => match(v) && (kind === 'all' || v.kind === kind || !!ql))
    out.push({ k: 'h', label: ql ? `Sonuçlar (${rest.length})` : kind === 'all' ? 'Tüm sürümler' : VK_TR[kind as VKind] }); rest.forEach(v => out.push({ k: 'v', v, key: v.id }))
    return out
  }, [all, q, kind, favs, recents, allowed, info])
  const items = rows.filter((r): r is Extract<Row, { k: 'v' }> => r.k === 'v')
  const close = (focus = true) => { setOpen(false); setQ(''); if (focus) btn.current?.focus() }
  useEffect(() => {
    if (!open) return
    // menü ve onay pencereleri (gövdeye taşınan öğeler) dışarı tıklama sayılmaz
    const down = (e: MouseEvent) => { const t = e.target as Element; if (!pop.current?.contains(t) && !btn.current?.contains(t) && !t.closest?.('.menu,.ov')) close(false) }
    const rs = () => close(false)
    document.addEventListener('pointerdown', down, true); window.addEventListener('resize', rs); return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('resize', rs) }
  }, [open])
  const show = () => {
    if (disabled || !btn.current) return
    setFavs(getFavs()); setRecents(getRecents()); void loadInfo()
    const r = btn.current.getBoundingClientRect(); setPos(place(r, Math.max(r.width, 420), 520)); setHi(0); setSt(0); setOpen(true)
  }
  const pick = (v: GameVer) => { pushRecent(v.id); onChange(v.id); close() }
  const ensure = (i: number) => { const l = list.current, r = items[i]; if (!l || !r) return; const top = rows.indexOf(r) * ROW; if (top < l.scrollTop) l.scrollTop = top; else if (top + ROW > l.scrollTop + l.clientHeight) l.scrollTop = top + ROW - l.clientHeight; setSt(l.scrollTop) }
  const move = (d: number) => { if (!items.length) return; const i = (hi + d + items.length) % items.length; setHi(i); ensure(i) }
  const onKey = (e: KeyboardEvent<HTMLElement>) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter') { e.preventDefault(); if (items[hi]) pick(items[hi].v) } else if (e.key === 'PageDown') { e.preventDefault(); move(8) } else if (e.key === 'PageUp') { e.preventDefault(); move(-8) } }
  // Kurulu sürümü kaldır: önce kullanım/etki planı gösterilir; kullanılan sürüm silinemez; yalnızca sürüm klasörü silinir
  const askRemove = async (id: string) => {
    const r = await window.tank?.vers.plan(id); if (!r || !r.ok) return
    const p = r.plan
    if (p.error) { await confirmDialog({ title: 'Sürüm kaldırılamaz', text: p.error, ok: 'Tamam', cancel: 'Kapat' }); return }
    if (p.blockedBy.length) { await confirmDialog({ title: 'Bu sürüm kullanımda', text: `Şu profiller bu sürümü kullanıyor: ${p.blockedBy.join(', ')}.\n\nÖnce profili silmen veya başka bir sürümle yeniden oluşturman gerekir. Dosyalar silinmedi.`, ok: 'Tamam', cancel: 'Kapat' }); return }
    const yes = await confirmDialog({ title: `Minecraft ${id} kaldırılsın mı?`, text: `Silinecek: ${p.dirs.join(', ')}\nKazanılacak alan: ${fmtBytes(p.size)}\n\nDünyaların, profillerin, modların, ayarların, hesabın ve diğer sürümlerin kullandığı ortak kitaplıklar/assets silinmez. Sürüm gerektiğinde yeniden indirilir.`, ok: 'Kaldır', danger: true })
    if (!yes) return
    const d = await window.tank?.vers.remove(id); if (d && !d.ok) await confirmDialog({ title: 'Kaldırılamadı', text: d.error, ok: 'Tamam', cancel: 'Kapat' }); void loadInfo()
  }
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
        <div className="vkinds" role="tablist">{KINDS.map(k => <button key={k} role="tab" aria-selected={kind === k} className={'vkc' + (kind === k ? ' on' : '')} onClick={() => { setKind(k); setHi(0); try { if (k !== 'installed') localStorage.setItem('tc.vk', k) } catch { /* yok say */ } }}>{k === 'all' ? 'Tümü' : k === 'installed' ? 'Kurulu' : VK_TR[k]}</button>)}</div>
        <div ref={list} className="sl vl" role="listbox" onScroll={e => setSt((e.currentTarget as unknown as HTMLElement).scrollTop)} style={{ maxHeight: Math.min(380, pos.maxH + 20) }}>
          {!items.length && !rows.some(r => r.k === 'i') && <div className="se">{kind === 'installed' ? (info === null ? 'Yükleniyor…' : q ? 'Eşleşen kurulu sürüm yok' : 'Henüz indirilmiş sürüm yok') : allowed && !allowed.size ? 'Desteklenen sürümler yükleniyor…' : 'Eşleşen sürüm yok'}</div>}
          <div style={{ height: rows.length * ROW, position: 'relative' }}>
            {rows.slice(first, last).map((r, k) => {
              const at = first + k, style = { position: 'absolute', top: at * ROW, left: 0, right: 0, height: ROW } as CSSProperties
              if (r.k === 'h') return <div key={'h' + at} className="sg" style={style}><span>{r.label}</span>{r.action && <button type="button" className="sgb" onClick={r.action.run}>{r.action.label}</button>}</div>
              if (r.k === 'i') { const e = r.e; return <div key={r.key} className="so vr off" style={style}><Ic n="box" size={15} className="vk old" /><span className="sn"><b title={e.id}>{LNAME[e.loader ?? ''] ?? 'Yükleyici'} · MC {e.mc || '?'}</b><small>{fmtBytes(e.size)}{e.usedBy.length ? ` · ${e.usedBy.join(', ')}` : ' · kullanan profil yok'}</small></span><MoreMenu items={[{ label: 'Kaldır…', icon: 'trash', danger: true, onClick: () => void askRemove(e.id) }]} tip="Sürüm işlemleri" /></div> }
              const v = r.v, idx = items.indexOf(r), fav = favs.includes(v.id), e = iv.get(v.id)
              return <div key={r.key} role="option" aria-selected={v.id === value} className={'so vr' + (idx === hi ? ' hi' : '') + (v.id === value ? ' on' : '')} style={style} onMouseMove={() => idx !== hi && setHi(idx)} onClick={() => pick(v)}>
                <Ic n={KIND_IC[v.kind]} size={15} className={'vk ' + v.kind} /><span className="sn"><b>{v.id}</b><small>{e ? `${fmtBytes(e.size)}${e.usedBy.length ? ' · ' + e.usedBy.join(', ') : ''}` : fmtDate(v.time)}</small></span>
                {v.id === latest && <i className="bdg lt">En güncel kararlı</i>}{v.id === newest && v.id !== latest && <i className="bdg nw">En yeni</i>}{e && <i className="bdg ok">Kurulu</i>}
                {r.recent ? <button type="button" className="fv" aria-label="Son kullanılanlardan çıkar" title="Son kullanılanlardan çıkar (dosyalar silinmez)" onClick={ev => { ev.stopPropagation(); removeRecent(v.id); setRecents(getRecents()) }}><Ic n="x" size={14} /></button>
                  : <button type="button" className={'fv' + (fav ? ' on' : '')} aria-label={fav ? 'Favoriden çıkar' : 'Favorilere ekle'} onClick={ev => { ev.stopPropagation(); setFavs(toggleFav(v.id)) }}><Ic n="star" size={14} /></button>}
                {e && <span onClick={ev => ev.stopPropagation()}><MoreMenu items={[{ label: 'Kurulu sürümü kaldır…', icon: 'trash', danger: true, onClick: () => void askRemove(v.id) }]} tip="Sürüm işlemleri" /></span>}
              </div>
            })}
          </div>
        </div>
        <div className="vfoot">{cur ? <><b>{cur.id}</b> · {VK_TR[cur.kind]} · {fmtDate(cur.time)} · {iv.has(cur.id) ? 'Kurulu' : info === null ? '…' : 'İlk başlatmada indirilir'}{note && <p>{note}</p>}</> : 'Bir sürüm seç'}</div>
      </div>, document.body)}
  </>)
}
