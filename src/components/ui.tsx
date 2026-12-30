import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { UI_ICONS } from '../lib/icons'

// ===== TankClient bileşen sistemi: tüm açılır pencereler body'ye taşınır (kırpılmaz), ESC/yön tuşları/Enter desteklenir =====
export const Ic = ({ n, size = 16, className = '' }: { n: string; size?: number; className?: string }) =>
  <svg className={'ic ' + className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: UI_ICONS[n] ?? '' }} />

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export interface Pos { left: number; top: number; width: number; maxH: number; up: boolean }
// Tetikleyicinin altına (yer yoksa üstüne) yerleştirir; pencere dışına taşmaz
export function place(r: DOMRect, w: number, h: number): Pos {
  const vw = window.innerWidth, vh = window.innerHeight, below = vh - r.bottom - 10, above = r.top - 10
  const up = below < Math.min(h, 220) && above > below, maxH = Math.max(120, Math.min(360, up ? above : below))
  return { left: clamp(r.left, 8, Math.max(8, vw - w - 8)), top: up ? r.top - 6 : r.bottom + 6, width: w, maxH, up }
}
function useOutside(refs: { current: HTMLElement | null }[], on: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return
    const down = (e: MouseEvent) => { if (!refs.some(r => r.current?.contains(e.target as Node))) on() }
    const close = () => on()
    document.addEventListener('pointerdown', down, true); window.addEventListener('resize', close); window.addEventListener('blur', close)
    return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('resize', close); window.removeEventListener('blur', close) }
  }, [active])
}

// ---------- Select ----------
export interface Opt { value: string; label: string; hint?: string; icon?: ReactNode; disabled?: boolean; group?: string }
type Row = { k: 'g'; label: string } | { k: 'o'; o: Opt; i: number }
const ROW = 34
export function Select({ value, options, onChange, placeholder = 'Seç…', searchable, disabled, title, className = '', minWidth = 160, renderValue, empty = 'Sonuç yok' }: {
  value: string; options: Opt[]; onChange: (v: string) => void; placeholder?: string; searchable?: boolean; disabled?: boolean; title?: string; className?: string; minWidth?: number; renderValue?: (o: Opt | undefined) => ReactNode; empty?: string }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(''), [hi, setHi] = useState(0), [pos, setPos] = useState<Pos | null>(null), [st, setSt] = useState(0)
  const btn = useRef<HTMLButtonElement | null>(null), pop = useRef<HTMLDivElement | null>(null), list = useRef<HTMLDivElement | null>(null), typed = useRef({ s: '', t: 0 })
  const cur = options.find(o => o.value === value)
  const rows = useMemo<Row[]>(() => {
    const ql = q.trim().toLowerCase(), out: Row[] = []; let g: string | undefined, idx = 0
    for (const o of options) {
      if (ql && !(o.label.toLowerCase().includes(ql) || (o.hint ?? '').toLowerCase().includes(ql))) continue
      if (o.group !== g) { g = o.group; if (g) out.push({ k: 'g', label: g }) }
      out.push({ k: 'o', o, i: idx++ })
    }
    return out
  }, [options, q])
  const opts = rows.filter((r): r is Extract<Row, { k: 'o' }> => r.k === 'o')
  const close = useCallback((focus = true) => { setOpen(false); setQ(''); if (focus) btn.current?.focus() }, [])
  useOutside([btn, pop], () => close(false), open)
  const show = () => {
    if (disabled || !btn.current) return
    const r = btn.current.getBoundingClientRect(); setPos(place(r, Math.max(r.width, minWidth), Math.min(360, rows.length * ROW + 52)))
    setHi(Math.max(0, options.filter(o => !q).findIndex(o => o.value === value))); setSt(0); setOpen(true)
  }
  useLayoutEffect(() => { if (open && list.current) { const at = opts[hi] ? rows.indexOf(opts[hi]) : 0; list.current.scrollTop = Math.max(0, at * ROW - 3 * ROW); setSt(list.current.scrollTop) } }, [open])
  useEffect(() => { if (!open) return; setHi(h => clamp(h, 0, Math.max(0, opts.length - 1))) }, [q])
  const ensure = (i: number) => { const l = list.current, o = opts[i]; if (!l || !o) return; const top = rows.indexOf(o) * ROW; if (top < l.scrollTop) l.scrollTop = top; else if (top + ROW > l.scrollTop + l.clientHeight) l.scrollTop = top + ROW - l.clientHeight; setSt(l.scrollTop) }
  const move = (d: number) => { if (!opts.length) return; let i = hi; for (let n = 0; n < opts.length; n++) { i = (i + d + opts.length) % opts.length; if (!opts[i].o.disabled) break } setHi(i); ensure(i) }
  const pick = (o?: Opt) => { if (!o || o.disabled) return; onChange(o.value); close() }
  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Home') { e.preventDefault(); setHi(0); ensure(0) } else if (e.key === 'End') { e.preventDefault(); setHi(opts.length - 1); ensure(opts.length - 1) }
    else if (e.key === 'PageDown') { e.preventDefault(); const i = Math.min(opts.length - 1, hi + 8); setHi(i); ensure(i) } else if (e.key === 'PageUp') { e.preventDefault(); const i = Math.max(0, hi - 8); setHi(i); ensure(i) }
    else if (e.key === 'Enter') { e.preventDefault(); pick(opts[hi]?.o) } else if (e.key === 'Tab') close(false)
    else if (!searchable && e.key.length === 1) { const t = typed.current, now = Date.now(); t.s = now - t.t > 700 ? e.key.toLowerCase() : t.s + e.key.toLowerCase(); t.t = now; const i = opts.findIndex(x => x.o.label.toLowerCase().startsWith(t.s)); if (i >= 0) { setHi(i); ensure(i) } }
  }
  const win = rows.length > 80, first = win ? Math.max(0, Math.floor(st / ROW) - 6) : 0, last = win ? Math.min(rows.length, Math.ceil((st + 400) / ROW) + 6) : rows.length
  return (<>
    <button type="button" ref={btn} className={'tsel ' + className + (open ? ' open' : '')} disabled={disabled} title={title} aria-haspopup="listbox" aria-expanded={open}
      onClick={() => (open ? close() : show())} onKeyDown={e => { if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show() } }}>
      <span className="tsv">{renderValue ? renderValue(cur) : cur ? <>{cur.icon}{cur.label}</> : <i className="tph">{placeholder}</i>}</span><Ic n="chev" size={14} className="tcv" />
    </button>
    {open && pos && createPortal(
      <div ref={pop} className={'selpop' + (pos.up ? ' up' : '')} style={{ left: pos.left, width: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }), maxHeight: pos.maxH } as CSSProperties} onKeyDown={onKey} role="presentation">
        {searchable && <div className="sq"><Ic n="search" size={14} /><input autoFocus value={q} placeholder="Ara…" onChange={e => setQ(e.target.value)} aria-label="Ara" /></div>}
        <div ref={list} className="sl" role="listbox" tabIndex={searchable ? -1 : 0} style={{ maxHeight: pos.maxH - (searchable ? 46 : 8) }}
          onScroll={e => win && setSt((e.currentTarget as unknown as HTMLElement).scrollTop)} onMouseDown={e => { if (!searchable) (e.currentTarget as unknown as HTMLElement).focus() }}>
          {!rows.length && <div className="se">{empty}</div>}
          <div style={win ? { height: rows.length * ROW, position: 'relative' } : undefined}>
            {rows.slice(first, last).map((r, k) => {
              const at = first + k, style = win ? { position: 'absolute', top: at * ROW, left: 0, right: 0, height: ROW } as CSSProperties : undefined
              if (r.k === 'g') return <div key={'g' + at} className="sg" style={style}>{r.label}</div>
              const o = r.o
              return <div key={o.value} role="option" aria-selected={o.value === value} aria-disabled={o.disabled} className={'so' + (r.i === hi ? ' hi' : '') + (o.value === value ? ' on' : '') + (o.disabled ? ' off' : '')} style={style}
                onMouseMove={() => r.i !== hi && setHi(r.i)} onClick={() => pick(o)}>{o.icon}<span className="sn">{o.label}</span>{o.hint && <small>{o.hint}</small>}{o.value === value && <Ic n="check" size={14} className="ck" />}</div>
            })}
          </div>
        </div>
      </div>, document.body)}
  </>)
}

// ---------- Slider (yön tuşları, sürükleme, bölgeler) ----------
export function Slider({ value, min, max, step = 1, onChange, zones, format = String, label, disabled }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; zones?: { from: number; to: number; tone: 'ok' | 'warn' | 'bad' }[]; format?: (v: number) => string; label?: string; disabled?: boolean }) {
  const tr = useRef<HTMLDivElement | null>(null), [drag, setDrag] = useState(false)
  const snap = (v: number) => clamp(Math.round((v - min) / step) * step + min, min, max), pct = max > min ? ((clamp(value, min, max) - min) / (max - min)) * 100 : 0
  const at = (x: number) => { const r = tr.current!.getBoundingClientRect(); onChange(snap(min + ((x - r.left) / Math.max(1, r.width)) * (max - min))) }
  return (
    <div className={'sld' + (disabled ? ' off' : '') + (drag ? ' drag' : '')} ref={tr} role="slider" tabIndex={disabled ? -1 : 0} aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={format(value)}
      onPointerDown={e => { if (disabled) return; (e.currentTarget as unknown as HTMLElement).setPointerCapture(e.pointerId); setDrag(true); at(e.clientX) }}
      onPointerMove={e => drag && at(e.clientX)} onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}
      onKeyDown={e => { const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : e.key === 'PageUp' ? step * 4 : e.key === 'PageDown' ? -step * 4 : 0; if (d) { e.preventDefault(); onChange(snap(value + d)) } else if (e.key === 'Home') { e.preventDefault(); onChange(min) } else if (e.key === 'End') { e.preventDefault(); onChange(max) } }}>
      <div className="sz">{zones?.map((z, i) => <i key={i} className={z.tone} style={{ left: ((z.from - min) / (max - min)) * 100 + '%', width: ((z.to - z.from) / (max - min)) * 100 + '%' }} />)}</div>
      <div className="st1"><i style={{ width: pct + '%' }} /></div>
      <b className="th1" style={{ left: pct + '%' }}>{drag && <em>{format(value)}</em>}</b>
    </div>
  )
}

// ---------- Check / Toggle ----------
export function Check({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; disabled?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={checked} disabled={disabled} className={'chk' + (checked ? ' on' : '')} onClick={() => onChange(!checked)}><span className="bx">{checked && <Ic n="check" size={12} />}</span>{label && <span>{label}</span>}</button>
}
export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={'tg' + (on ? ' on' : '')} onClick={() => onChange(!on)} />
}

// ---------- Tip (ipucu) ----------
export function Tip({ text, children }: { text: string; children: ReactNode }) {
  const [p, setP] = useState<{ x: number; y: number; up: boolean } | null>(null), el = useRef<HTMLSpanElement | null>(null), t = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hide = () => { if (t.current) clearTimeout(t.current); t.current = null; setP(null) }
  const show = () => { if (t.current) clearTimeout(t.current); t.current = setTimeout(() => { const r = el.current?.getBoundingClientRect(); if (r) setP({ x: clamp(r.left + r.width / 2, 90, window.innerWidth - 90), y: r.top > 48 ? r.top - 8 : r.bottom + 8, up: r.top > 48 }) }, 350) }
  useEffect(() => hide, [])
  // Görünürken: tıklama, tuş, kaydırma, pencere odağı kaybı, modal açılışı veya sekme gizlenmesi ipucunu hemen kapatır
  useEffect(() => {
    if (!p) return
    const off = () => hide(), vis = () => { if (document.hidden) hide() }, opts = { capture: true, passive: true } as AddEventListenerOptions
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off, true); window.addEventListener('scroll', off, opts); window.addEventListener('blur', off); window.addEventListener('tc:overlay', off); document.addEventListener('visibilitychange', vis)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off, true); window.removeEventListener('scroll', off, opts); window.removeEventListener('blur', off); window.removeEventListener('tc:overlay', off); document.removeEventListener('visibilitychange', vis) }
  }, [p])
  return <span ref={el} className="tipw" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>{children}{p && createPortal(<div className={'tip' + (p.up ? ' up' : '')} role="tooltip" style={{ left: p.x, top: p.y }}>{text}</div>, document.body)}</span>
}
export const IconBtn = ({ icon, tip, onClick, disabled, danger, className = '' }: { icon: string; tip: string; onClick: () => void; disabled?: boolean; danger?: boolean; className?: string }) =>
  <Tip text={tip}><button type="button" className={'ibt ' + className + (danger ? ' dg' : '')} aria-label={tip} disabled={disabled} onClick={e => { e.stopPropagation(); onClick() }}><Ic n={icon} size={16} /></button></Tip>

// ---------- Menü (⋯ ve sağ tık) ----------
export interface MenuItem { label: string; icon?: string; danger?: boolean; disabled?: boolean; onClick: () => void; sep?: boolean }
export function PopMenu({ at, items, onClose, anchor }: { at?: { x: number; y: number }; anchor?: DOMRect; items: MenuItem[]; onClose: () => void }) {
  const el = useRef<HTMLDivElement | null>(null), [hi, setHi] = useState(0), [pos, setPos] = useState({ left: 0, top: 0 })
  useOutside([el], onClose, true)
  useLayoutEffect(() => {
    const w = 208, h = items.length * 36 + 12, vw = window.innerWidth, vh = window.innerHeight
    const x = at ? at.x : (anchor!.right - w), y = at ? at.y : anchor!.bottom + 6
    setPos({ left: clamp(x, 8, vw - w - 8), top: y + h > vh - 8 ? Math.max(8, (at ? y : anchor!.top - 6) - h) : y }); el.current?.focus()
  }, [])
  const go = (i: number) => { const it = items[i]; if (it && !it.disabled) { onClose(); it.onClick() } }
  const move = (d: number) => { let i = hi; for (let n = 0; n < items.length; n++) { i = (i + d + items.length) % items.length; if (!items[i].disabled) break } setHi(i) }
  return createPortal(<div ref={el} className="menu" role="menu" tabIndex={-1} style={pos} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } else if (e.key === 'ArrowDown') { e.preventDefault(); move(1) } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) } else if (e.key === 'Enter') { e.preventDefault(); go(hi) } }}>
    {items.map((it, i) => <div key={it.label}>{it.sep && <hr />}<div role="menuitem" aria-disabled={it.disabled} className={'mi' + (i === hi ? ' hi' : '') + (it.danger ? ' dg' : '') + (it.disabled ? ' off' : '')} onMouseMove={() => setHi(i)} onClick={e => { e.stopPropagation(); go(i) }}>{it.icon && <Ic n={it.icon} size={15} />}{it.label}</div></div>)}
  </div>, document.body)
}
export function MoreMenu({ items, tip = 'Diğer işlemler' }: { items: MenuItem[]; tip?: string }) {
  const [rect, setRect] = useState<DOMRect | null>(null), b = useRef<HTMLButtonElement | null>(null)
  return <><Tip text={tip}><button type="button" ref={b} className="ibt" aria-label={tip} aria-haspopup="menu" aria-expanded={!!rect} onClick={e => { e.stopPropagation(); setRect(rect ? null : b.current!.getBoundingClientRect()) }}><Ic n="more" size={16} /></button></Tip>{rect && <PopMenu anchor={rect} items={items} onClose={() => setRect(null)} />}</>
}

// ---------- Modal ve onay penceresi ----------
export function Modal({ onClose, children, width = 520, label, dismiss = true, closable = false }: { onClose: () => void; children: ReactNode; width?: number; label: string; dismiss?: boolean; closable?: boolean }) {
  const box = useRef<HTMLDivElement | null>(null), prev = useRef<Element | null>(null)
  useEffect(() => {
    window.dispatchEvent(new Event('tc:overlay')) // açık ipuçları/menüler temizlenir
    prev.current = document.activeElement; const first = box.current?.querySelector<HTMLElement>('input,button:not([disabled]),select,[tabindex="0"]'); first?.focus()
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && dismiss) { e.stopPropagation(); onClose() }
      if (e.key === 'Tab' && box.current) { const f = Array.from(box.current.querySelectorAll<HTMLElement>('input,button:not([disabled]),[tabindex="0"]')).filter(x => x.offsetParent !== null); if (!f.length) return; const a = document.activeElement; if (e.shiftKey && a === f[0]) { e.preventDefault(); f[f.length - 1].focus() } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus() } }
    }
    document.addEventListener('keydown', key); return () => { document.removeEventListener('keydown', key); (prev.current as HTMLElement | null)?.focus?.() }
  }, [])
  return createPortal(<div className="ov" onMouseDown={e => { if (dismiss && e.target === e.currentTarget) onClose() }}><div ref={box} className="mdl f" role="dialog" aria-modal="true" aria-label={label} style={{ width: `min(${width}px, calc(100vw - 32px))` }}>{closable && <button type="button" className="mx" aria-label="Kapat" onClick={onClose}><Ic n="x" size={16} /></button>}{children}</div></div>, document.body)
}
let ask: ((o: ConfirmOpts) => Promise<boolean>) | null = null
export interface ConfirmOpts { title: string; text?: string; ok?: string; cancel?: string; danger?: boolean }
export const confirmDialog = (o: ConfirmOpts): Promise<boolean> => (ask ? ask(o) : Promise.resolve(false))
export function DialogHost() {
  const [cur, setCur] = useState<(ConfirmOpts & { res: (v: boolean) => void }) | null>(null)
  useEffect(() => { ask = o => new Promise(res => setCur({ ...o, res })); return () => { ask = null } }, [])
  if (!cur) return null
  const done = (v: boolean) => { cur.res(v); setCur(null) }
  return <Modal label={cur.title} width={440} onClose={() => done(false)}>
    <h3>{cur.title}</h3>{cur.text && <p className="st" style={{ whiteSpace: 'pre-line', margin: 0 }}>{cur.text}</p>}
    <div className="acts"><button className="btn g" onClick={() => done(false)}>{cur.cancel ?? 'Vazgeç'}</button><button className={'btn' + (cur.danger ? ' dgr' : '')} onClick={() => done(true)}>{cur.ok ?? 'Tamam'}</button></div>
  </Modal>
}

// ---------- Sekmeler, iskelet, boş/hata ekranları ----------
export function Tabs<T extends string>({ tabs, value, onChange, className = '' }: { tabs: [T, string][]; value: T; onChange: (v: T) => void; className?: string }) {
  const move = (e: KeyboardEvent<HTMLElement>, i: number) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; onChange(tabs[n][0]); (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus() }
  return <div className={'tabs ' + className} role="tablist">{tabs.map(([k, v], i) => <button key={k} role="tab" aria-selected={value === k} tabIndex={value === k ? 0 : -1} className={'fc' + (value === k ? ' on' : '')} onClick={() => onChange(k)} onKeyDown={e => move(e, i)}>{v}</button>)}</div>
}
export const Skeleton = ({ w = '100%', h = 14, r = 8, className = '' }: { w?: number | string; h?: number; r?: number; className?: string }) => <span className={'skel ' + className} style={{ width: w, height: h, borderRadius: r }} />
export const Spinner = ({ size = 18 }: { size?: number }) => <span className="tspin" style={{ width: size, height: size }} role="status" aria-label="Yükleniyor" />
export const Empty = ({ icon = 'box', title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) => <div className="empty2"><Ic n={icon} size={30} /><b>{title}</b>{text && <p>{text}</p>}{action}</div>
export const ErrorState = ({ title, text, onRetry }: { title: string; text?: string; onRetry?: () => void }) => <div className="empty2 err"><Ic n="warn" size={30} /><b>{title}</b>{text && <p>{text}</p>}{onRetry && <button className="btn g" onClick={onRetry}>Tekrar dene</button>}</div>
