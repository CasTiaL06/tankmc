import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Thumb } from './Thumb'
import ProfileIcon from './ProfileIcon'
import { Check, Empty, Ic, IconBtn, MoreMenu, Select, Toggle, confirmDialog } from './ui'
import type { Opt } from './ui'
import { Detail } from '../pages/ModLibrary'
import { modActions } from '../lib/useModActions'
import { LN } from '../lib/labels'
import type { Game } from '../lib/useGame'

type Filter = 'all' | 'on' | 'off' | 'upd' | 'miss' | 'local'
const SORTS: Opt[] = [{ value: 'name', label: 'Ada göre (A–Z)' }, { value: 'status', label: 'Duruma göre' }, { value: 'recent', label: 'Son eklenen önce' }]
const hitOf = (m: ModRec): ModHit => ({ id: m.projectId, slug: '', title: m.title, desc: '', icon: m.icon, author: '', downloads: 0, follows: 0, cats: [], loaders: [], cover: null, updated: '', type: 'mod' })
const isLocal = (m: ModRec) => m.projectId.startsWith('file-')

// Profile özel mod yönetim penceresi: Kütüphane'den ayrılmadan kurulu modları arama, süzme, toplu işlem, güncelleme, sürüm değiştirme ve ayrıntı
export default function ProfileMods({ inst, g, toast, put, onClose, onAdd }: { inst: Inst; g: Game; toast: (m: string) => void; put: (i: Inst) => void; onClose: () => void; onAdd: () => void }) {
  const t = window.tank!, locked = g.busy || g.live, act = modActions(inst, put, toast, locked)
  const [q, setQ] = useState(''), [filter, setFilter] = useState<Filter>('all'), [sort, setSort] = useState('name'), [sel, setSel] = useState<Set<string>>(new Set()), [pick, setPick] = useState(false)
  const [upd, setUpd] = useState<Map<string, ModUpdate>>(new Map()), [checking, setChecking] = useState(false), [checked, setChecked] = useState(false), [detail, setDetail] = useState<ModRec | null>(null), [busy, setBusy] = useState(false)
  const search = useRef<HTMLInputElement | null>(null)
  const needsMissing = (m: ModRec) => (m.needs ?? []).filter(n => !inst.mods.some(x => x.projectId === n && x.enabled))
  const nameOf = (id: string) => inst.mods.find(x => x.projectId === id)?.title ?? id
  useEffect(() => {
    const k = (e: globalThis.KeyboardEvent) => {
      const over = !!document.querySelector('.ov,.dr,.selpop,.menu')
      if (e.key === 'Escape' && !over) { e.stopPropagation(); onClose() }
      else if (e.key === '/' && !over && document.activeElement?.tagName !== 'INPUT') { e.preventDefault(); search.current?.focus() }
    }
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  }, [])
  useEffect(() => { setSel(s => new Set(Array.from(s).filter(id => inst.mods.some(m => m.projectId === id)))) }, [inst.mods.length])
  const counts = useMemo(() => ({ all: inst.mods.length, on: inst.mods.filter(m => m.enabled).length, off: inst.mods.filter(m => !m.enabled).length, upd: upd.size, miss: inst.mods.filter(m => needsMissing(m).length).length, local: inst.mods.filter(isLocal).length }), [inst.mods, upd])
  const list = useMemo(() => {
    const ql = q.trim().toLowerCase()
    const l = inst.mods.map((m, i) => ({ m, i })).filter(({ m }) => (!ql || m.title.toLowerCase().includes(ql) || m.file.toLowerCase().includes(ql)) && (filter === 'all' || (filter === 'on' && m.enabled) || (filter === 'off' && !m.enabled) || (filter === 'upd' && upd.has(m.projectId)) || (filter === 'miss' && needsMissing(m).length > 0) || (filter === 'local' && isLocal(m))))
    l.sort((a, b) => sort === 'recent' ? b.i - a.i : sort === 'status' ? (+a.m.enabled - +b.m.enabled) || a.m.title.localeCompare(b.m.title, 'tr') : a.m.title.localeCompare(b.m.title, 'tr'))
    return l.map(x => x.m)
  }, [inst.mods, q, filter, sort, upd])
  const check = async () => {
    setChecking(true); const r = await t.mods.check(inst.id); setChecking(false)
    if (!r.ok) return toast(r.error)
    setUpd(new Map(r.updates.map(u => [u.projectId, u]))); setChecked(true)
    toast(r.updates.length ? `${r.updates.length} güncelleme var.` : r.failed || r.unverified ? `Güncelleme yok; ${r.failed + r.unverified} mod doğrulanamadı.` : 'Tüm modlar güncel.')
  }
  const toggleSel = (id: string) => setSel(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const chosen = inst.mods.filter(m => sel.has(m.projectId))
  // Toplu işlem: seçilmeyen etkin modların gerektirdiği modlar için tek bir uyarı; onaydan sonra sırayla uygulanır
  const bulk = async (kind: 'on' | 'off' | 'rm') => {
    if (locked) return toast('Oyun hazırlanırken veya çalışırken mod değişikliği yapılamaz.')
    const targets = chosen.filter(m => kind === 'on' ? !m.enabled : kind === 'off' ? m.enabled : true); if (!targets.length) return toast('Seçili modlarda yapılacak işlem yok.')
    const ids = new Set(targets.map(m => m.projectId))
    const hit = kind === 'on' ? [] : targets.map(m => ({ m, by: inst.mods.filter(x => x.enabled && !ids.has(x.projectId) && x.needs?.includes(m.projectId)).map(x => x.title) })).filter(x => x.by.length)
    const text = [kind === 'rm' ? `${targets.length} mod profilden silinir.` : `${targets.length} mod ${kind === 'on' ? 'etkinleştirilir' : 'devre dışı bırakılır'}.`, ...hit.map(x => `• ${x.m.title} → ${x.by.join(', ')} gerektiriyor`)].join('\n')
    if (!(await confirmDialog({ title: kind === 'rm' ? 'Seçili modlar kaldırılsın mı?' : kind === 'on' ? 'Seçili modlar etkinleştirilsin mi?' : 'Seçili modlar devre dışı bırakılsın mı?', text: hit.length ? text + '\n\nBu modlara bağlı olanlar oyunda hata verebilir.' : text, ok: kind === 'rm' ? 'Kaldır' : 'Uygula', danger: kind !== 'on' && (hit.length > 0 || kind === 'rm') }))) return
    setBusy(true); let ok = 0, fail = ''
    for (const m of targets) { const r = kind === 'rm' ? await t.mods.uninstall(inst.id, m.projectId, true) : await t.mods.toggle(inst.id, m.projectId, true); if (r.ok) { put(r.instance); ok++ } else { fail = r.error; break } }
    setBusy(false); setSel(new Set()); toast(fail ? `${ok} işlem yapıldı; durdu: ${fail}` : `${ok} mod için işlem tamamlandı.`)
  }
  const copyList = async () => { try { await navigator.clipboard.writeText(inst.mods.map(m => `${m.title}${m.version ? ' ' + m.version : ''}${m.enabled ? '' : ' (devre dışı)'}`).join('\n')); toast('Mod listesi panoya kopyalandı.') } catch { toast('Panoya kopyalanamadı.') } }
  const chips: [Filter, string, number][] = [['all', 'Tümü', counts.all], ['on', 'Etkin', counts.on], ['off', 'Devre dışı', counts.off], ...(checked ? [['upd', 'Güncelleme', counts.upd] as [Filter, string, number]] : []), ...(counts.miss ? [['miss', 'Eksik bağımlılık', counts.miss] as [Filter, string, number]] : []), ...(counts.local ? [['local', 'Yerel', counts.local] as [Filter, string, number]] : [])]
  return createPortal(
    <div className="pmo" onMouseDown={e => { if (e.target === e.currentTarget && !document.querySelector('.ov,.dr')) onClose() }}>
      <div className="pm" role="dialog" aria-modal="true" aria-label={`${inst.name} mod yönetimi`}>
        <div className="pm-h"><div className="pm-ic"><ProfileIcon p={inst} /></div>
          <div className="pm-t"><h2>{inst.name}</h2><div className="chips"><span>MC {inst.mc}</span><span>{LN[inst.loader] ?? inst.loader}{inst.loaderVersion ? ` ${inst.loaderVersion}` : ''}</span><span>{counts.on} etkin{counts.off ? ` · ${counts.off} devre dışı` : ''}</span></div></div>
          <div className="pm-a"><button className="btn" onClick={onAdd}><Ic n="mods" size={14} /> MOD EKLE</button>
            <button className="btn g" disabled={checking || !inst.mods.length} onClick={() => void check()}><Ic n="refresh" size={14} /> {checking ? 'KONTROL EDİLİYOR…' : 'GÜNCELLEMELERİ KONTROL ET'}</button>
            <MoreMenu items={[{ label: 'Mods klasörünü aç', icon: 'folder', onClick: () => void t.prof.openFolder(inst.id).then(r => { if (!r.ok) toast(r.error) }) }, { label: 'Mod listesini kopyala', icon: 'copy', onClick: () => void copyList() }]} />
            <IconBtn icon="x" tip="Kapat (Esc)" onClick={onClose} /></div></div>
        {locked && <div className="cmsg warn pm-w"><Ic n="info" size={15} /><span>Oyun hazırlanırken veya çalışırken mod değişikliği yapılamaz; yalnızca inceleyebilirsin.</span></div>}
        <div className="pm-tb">
          <label className="srch"><Ic n="search" size={15} /><input ref={search} value={q} onChange={e => setQ(e.target.value)} placeholder="Kurulu modlarda ara…  ( / )" aria-label="Kurulu modlarda ara" />{q && <button className="clr" aria-label="Temizle" onClick={() => setQ('')}><Ic n="x" size={13} /></button>}</label>
          <Select value={sort} options={SORTS} onChange={setSort} minWidth={190} title="Sıralama" />
          <button className={'fc' + (pick ? ' on' : '')} aria-pressed={pick} onClick={() => { setPick(p => !p); setSel(new Set()) }}><Ic n="check" size={13} /> Seç</button></div>
        <div className="pm-chips" role="tablist">{chips.map(([k, l, n]) => <button key={k} role="tab" aria-selected={filter === k} className={'vkc' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l} <small>{n}</small></button>)}</div>
        {pick && <div className="pm-bulk"><Check checked={list.length > 0 && list.every(m => sel.has(m.projectId))} onChange={v => setSel(v ? new Set(list.map(m => m.projectId)) : new Set())} label={`${sel.size} seçili`} />
          <span style={{ flex: 1 }} /><button className="btn g sm" disabled={!sel.size || busy || locked} onClick={() => void bulk('on')}>Etkinleştir</button><button className="btn g sm" disabled={!sel.size || busy || locked} onClick={() => void bulk('off')}>Devre dışı bırak</button><button className="btn g sm" disabled={!sel.size || busy || locked} onClick={() => void bulk('rm')}><Ic n="trash" size={13} /> Kaldır</button></div>}
        <div className="pm-list">
          {!inst.mods.length && <Empty icon="mods" title="Bu profilde mod yok" text="Modrinth’ten mod eklemek için “Mod ekle”yi kullan." action={<button className="btn" onClick={onAdd}>MOD EKLE</button>} />}
          {inst.mods.length > 0 && !list.length && <Empty icon="search" title="Eşleşen mod yok" text="Aramayı veya süzgeci değiştir." action={<button className="btn g" onClick={() => { setQ(''); setFilter('all') }}>Süzgeçleri temizle</button>} />}
          {list.map(m => { const u = upd.get(m.projectId), miss = needsMissing(m), local = isLocal(m); return (
            <div key={m.projectId} className={'mrow2 inrow pmrow' + (m.enabled ? '' : ' dis') + (sel.has(m.projectId) ? ' picked' : '')}>
              {pick && <Check checked={sel.has(m.projectId)} onChange={() => toggleSel(m.projectId)} />}
              <div className="dimable clk" role="button" tabIndex={0} title="Ayrıntılar, sürümler ve bağımlılıklar" onClick={() => (pick ? toggleSel(m.projectId) : setDetail(m))} onKeyDown={e => { if (e.key === 'Enter') setDetail(m) }}>
                <Thumb src={m.icon} name={m.title} size={44} />
                <div className="mbody"><div className="mtop"><b>{m.title}</b>{!m.enabled && <i className="bdg off">Devre dışı</i>}{u && <i className="bdg nw">Güncelleme: {u.to}</i>}{local && <i className="bdg" title="Modrinth ile eşleşmedi">Yerel</i>}{m.dep && <i className="bdg">bağımlılık</i>}{m.pack && <i className="bdg">paket</i>}{miss.length > 0 && <i className="bdg bad" title={miss.map(nameOf).join(', ')}>Eksik: {miss.map(nameOf).slice(0, 2).join(', ')}{miss.length > 2 ? '…' : ''}</i>}</div>
                  <p className="mdesc">{m.version ? `Sürüm ${m.version} · ` : ''}{m.file}{m.enabled ? '' : '.disabled'}</p></div></div>
              <div className="mside row">{u && <button className="btn sm" disabled={locked} onClick={() => void act.change(m, { id: '', number: u.to }).then(ok => { if (ok) setUpd(x => { const n = new Map(x); n.delete(m.projectId); return n }) })}>GÜNCELLE</button>}
                <Toggle on={m.enabled} onChange={() => void act.toggle(m)} label={m.enabled ? 'Devre dışı bırak' : 'Etkinleştir'} disabled={locked} />
                <MoreMenu tip="Mod işlemleri" items={[{ label: 'Ayrıntılar ve sürümler', icon: 'info', onClick: () => setDetail(m) }, { label: 'Kaldır', icon: 'trash', danger: true, sep: true, disabled: locked, onClick: () => void act.remove(m) }]} /></div>
            </div>) })}
        </div>
        <div className="pm-f st">{list.length} / {inst.mods.length} mod gösteriliyor{checked ? ' · güncelleme denetimi yapıldı' : ''} · Esc kapatır, / aramaya gider</div>
      </div>
      {detail && !isLocal(detail) && <Detail g={g} hit={hitOf(detail)} kind="mod" inst={inst} insts={[inst]} toast={toast} onClose={() => setDetail(null)} onInst={put} onPack={() => {}} onSelect={() => {}} />}
      {detail && isLocal(detail) && <div className="pm-local"><div className="cmsg warn"><Ic n="info" size={15} /><span>“{detail.title}” Modrinth ile eşleştirilemedi (elle eklenmiş veya eski kayıt); güncelleme ve sürüm değiştirme kapalı. Etkinleştir/kaldır işlemleri listeden yapılabilir.</span><button className="btn g sm" onClick={() => setDetail(null)}>Tamam</button></div></div>}
    </div>, document.body)
}
