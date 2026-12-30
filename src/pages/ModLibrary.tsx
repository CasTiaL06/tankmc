import { memo, useEffect, useMemo, useRef, useState } from 'react'
import PageHead from '../components/PageHead'
import Markdown from '../components/Markdown'
import FeaturedCard from '../components/FeaturedCard'
import ProfileForm from '../components/ProfileForm'
import { Thumb } from '../components/Thumb'
import { Empty, ErrorState, Ic, Modal, Select, Skeleton, Tabs, Toggle, confirmDialog } from '../components/ui'
import type { Opt } from '../components/ui'
import { CAT_TR, DEP_TR, LN, SIDE } from '../lib/labels'
import { LruCache } from '../lib/searchcache'
import { latest } from '../lib/latest'
import { listStatus } from '../lib/listState'
import { openLink } from '../lib/links'
import { fmtBytes } from '../lib/fmt'
import { modActions } from '../lib/useModActions'
import type { Game } from '../lib/useGame'
import type { Profiles } from '../lib/useProfiles'

type Kind = 'mod' | 'modpack' | 'shader' | 'resourcepack' | 'datapack'
type Tab = Kind | 'installed'
const TABS: [Tab, string][] = [['mod', 'Modlar'], ['modpack', 'Mod Paketleri'], ['shader', 'Shader’lar'], ['resourcepack', 'Kaynak Paketleri'], ['datapack', 'Veri Paketleri'], ['installed', 'Kurulu']]
const SORTS: Opt[] = [{ value: 'relevance', label: 'İlgililik' }, { value: 'downloads', label: 'En çok indirilen' }, { value: 'follows', label: 'En çok takip edilen', hint: 'Modrinth’te gerçek “trend” verisi yok' }, { value: 'newest', label: 'En yeni' }, { value: 'updated', label: 'Son güncellenen' }]
const TYPE_TR = { release: 'Kararlı', beta: 'Beta', alpha: 'Alfa' }
const CK_TR: Record<string, string> = { shader: 'Shader', resourcepack: 'Kaynak paketi', datapack: 'Veri paketi' }
const fmt = new Intl.NumberFormat('tr-TR', { notation: 'compact' })
const mcText = (mc: string[]) => `MC ${mc.slice(0, 3).join(', ')}${mc.length > 3 ? ` +${mc.length - 3}` : ''}`
interface View { q: string; cat: string; sort: string; compat: boolean }
const DEF: View = { q: '', cat: '', sort: 'relevance', compat: true }
// Modül düzeyi önbellekler (sınırlı): arama sonuçları 30 sn "taze", kategori ve çeviriler oturum boyunca
const searchCache = new LruCache<{ hits: ModHit[]; total: number }>(40, 30_000), catCache = new Map<string, string[]>(), trCache = new Map<string, string>()
const saved: Partial<Record<Tab, View>> = {}, scrolls: Partial<Record<Tab, number>> = {}

// ---------- Ayrıntı paneli ----------
type Compat = { s: 'loading' } | { s: 'ok'; versions: ProjVersion[]; total: number; rec: string | null } | { s: 'err'; msg: string; kind?: string }
export function Detail({ g, hit, kind, inst, insts, toast, onClose, onInst, onPack, onSelect }: { g: Game; hit: ModHit; kind: Kind; inst: Inst | undefined; insts: Inst[]; toast: (m: string) => void; onClose: () => void; onInst: (i: Inst) => void; onPack: (i: Inst) => void; onSelect: (id: string) => void }) {
  const t = window.tank!
  const [proj, setProj] = useState<ModProject | null>(null), [err, setErr] = useState<{ msg: string; kind?: string } | null>(null), [compat, setCompat] = useState<Compat>({ s: 'loading' })
  const [tab, setTab] = useState<'gen' | 'sur' | 'bag' | 'gal' | 'not' | 'lis'>('gen'), [sel, setSel] = useState(''), [busy, setBusy] = useState(false), [worlds, setWorlds] = useState<string[]>([]), [world, setWorld] = useState('')
  const [more, setMore] = useState(false), [mode, setMode] = useState<'compat' | 'all'>('compat'), [f, setF] = useState({ mc: '', loader: '', type: '', q: '' }), [page, setPage] = useState(1), [open, setOpen] = useState<string | null>(null)
  const [chg, setChg] = useState<Record<string, string>>({}), [preset, setPreset] = useState<{ name: string; loader?: string; mc?: string } | null>(null), [shot, setShot] = useState<string | null>(null), [retry, setRetry] = useState(0)
  useEffect(() => { setProj(null); setErr(null); let alive = true; t.mods.detail(hit.id).then(r => { if (!alive) return; if (r.ok) setProj(r.project); else setErr({ msg: r.error, kind: r.kind }) }); return () => { alive = false } }, [hit.id, retry])
  useEffect(() => {
    setCompat({ s: 'loading' }); if (kind !== 'modpack' && !inst) { setCompat({ s: 'ok', versions: [], total: 0, rec: null }); return }
    let alive = true; t.mods.compat(hit.id, kind, inst?.id ?? '').then(r => { if (!alive) return; setCompat(r.ok ? { s: 'ok', versions: r.versions, total: r.total, rec: r.recommended } : { s: 'err', msg: r.error, kind: r.kind }) })
    return () => { alive = false }
  }, [hit.id, kind, inst?.id, inst?.mc, inst?.loader, retry])
  useEffect(() => { if (kind === 'datapack' && inst) t.prof.worlds(inst.id).then(r => { if (r.ok) { setWorlds(r.worlds); setWorld(w => (r.worlds.includes(w) ? w : r.worlds[0] ?? '')) } }) }, [kind, inst?.id])
  useEffect(() => { const k = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.ov,.selpop,.menu')) onClose() }; document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k) }, [])
  const cv = compat.s === 'ok' ? compat.versions : []
  // Bu mod seçili profilde kuruluysa ayrıntı ekranı "yönetim" moduna geçer (aynı modu ikinci kez kurmaya yönlendirmez)
  const rec = kind === 'mod' ? inst?.mods.find(m => m.projectId === hit.id) : undefined
  const act = modActions(inst, onInst, toast, g.busy || g.live)
  const [upd, setUpd] = useState<OneCheck | 'loading' | null>(null), [fsize, setFsize] = useState<number | null | undefined>(undefined)
  useEffect(() => { setUpd(null) }, [hit.id, inst?.id, rec?.versionId])
  useEffect(() => { setFsize(undefined); if (inst && rec) t.mods.fsize(inst.id, rec.projectId).then(r => setFsize(r.ok ? r.size : null)) }, [inst?.id, rec?.projectId, rec?.file, rec?.enabled])
  useEffect(() => { if (rec && proj && proj.versions.some(v => v.id === rec.versionId)) setSel(rec.versionId) }, [proj, rec?.versionId])
  const doCheck = async () => { if (!inst || !rec) return; setUpd('loading'); const r = await t.mods.check1(inst.id, rec.projectId); setUpd(r.ok ? r : { status: 'error', message: r.error, kind: r.kind }) }
  const instVer = rec ? proj?.versions.find(v => v.id === rec.versionId) : undefined
  useEffect(() => { if (compat.s === 'ok' && !cv.some(v => v.id === sel)) setSel(compat.rec ?? cv[0]?.id ?? '') }, [compat])
  const isCompat = (v: ProjVersion) => kind === 'modpack' ? v.hasPack : !inst ? false : v.mc.includes(inst.mc) && (kind !== 'mod' || v.loaders.includes(inst.loader))
  const installedVer = (v: ProjVersion) => !!inst && (kind === 'mod' ? inst.mods.some(m => m.projectId === hit.id && m.versionId === v.id) : (inst.content ?? []).some(r => r.versionId === v.id))
  const installed = !!proj && !!inst && (kind === 'mod' ? inst.mods.some(m => m.projectId === proj.id) : kind === 'modpack' ? false : !!inst.content?.some(r => r.kind === kind && r.projectId === proj.id && (kind !== 'datapack' || r.world === world)))
  const doInstall = async (versionId: string) => {
    if (!proj) return; setBusy(true)
    try {
      if (kind === 'modpack') { const r = await t.mods.installPack(proj.id, versionId); if (!r.ok) return toast(r.error); onPack(r.instance); toast(`“${r.instance.name}” yeni profil olarak kuruldu.`); onClose(); return }
      if (!inst) return toast('Önce bir profil oluştur.')
      if (kind === 'mod') { const r = await t.mods.install(inst.id, proj.id, versionId); if (!r.ok) return toast(r.error); onInst(r.instance); toast(r.installed.length ? `Kuruldu: ${r.installed.join(', ')}` : 'Mod zaten kurulu.'); return }
      const r = await t.cont.install(inst.id, kind, proj.id, versionId, kind === 'datapack' ? world : undefined)
      if (!r.ok) return toast(r.error); onInst(r.instance); toast(['Kuruldu.', ...r.warnings].join(' '))
    } finally { setBusy(false) }
  }
  const loadChg = (v: ProjVersion) => { if (v.changelog || chg[v.id] !== undefined) return; setChg(c => ({ ...c, [v.id]: '' })); t.mods.changelog(v.id).then(r => setChg(c => ({ ...c, [v.id]: r.ok ? r.changelog || ' ' : ' ' }))) }
  const selV = proj?.versions.find(v => v.id === sel) ?? cv.find(v => v.id === sel)
  const mcOpts = useMemo<Opt[]>(() => { const s = new Set<string>(); for (const v of proj?.versions ?? []) for (const m of v.mc) s.add(m); return [{ value: '', label: 'Tüm Minecraft sürümleri' }, ...[...s].map(m => ({ value: m, label: m }))] }, [proj])
  const ldOpts = useMemo<Opt[]>(() => { const s = new Set<string>(); for (const v of proj?.versions ?? []) for (const l of v.loaders) s.add(l); return [{ value: '', label: 'Tüm yükleyiciler' }, ...[...s].map(l => ({ value: l, label: LN[l] ?? l }))] }, [proj])
  const list = useMemo(() => {
    const base = mode === 'compat' ? cv : proj?.versions ?? [], q = f.q.trim().toLowerCase()
    return base.filter(v => (!f.mc || v.mc.includes(f.mc)) && (!f.loader || v.loaders.includes(f.loader)) && (!f.type || v.type === f.type) && (!q || v.number.toLowerCase().includes(q) || v.name.toLowerCase().includes(q)))
  }, [mode, cv, proj, f])
  useEffect(() => setPage(1), [mode, f])
  const profsFor = (v: ProjVersion) => insts.filter(i => v.mc.includes(i.mc) && (kind !== 'mod' || v.loaders.includes(i.loader)))
  const vopts: Opt[] = cv.map(v => ({ value: v.id, label: `${v.number}${v.id === (compat.s === 'ok' ? compat.rec : '') ? ' ★ önerilen' : ''}`, hint: `${TYPE_TR[v.type]} · ${v.date}` }))
  const iopts: Opt[] = insts.map(i => ({ value: i.id, label: i.name, hint: `${i.mc} · ${LN[i.loader] ?? i.loader}` }))
  // Kurulu modda bağımlılıklar KURULU sürümün metadata'sından gelir (yoksa kayıttaki 'needs'); yalnızca doğrulanabilir ilişkiler gösterilir
  const baseDeps = rec ? (instVer ? instVer.deps : (rec.needs ?? []).map(projectId => ({ projectId, type: 'required' }))) : (selV?.deps ?? [])
  const deps = baseDeps.map(d => ({ ...d, name: proj?.depNames[d.projectId] ?? inst?.mods.find(x => x.projectId === d.projectId)?.title ?? d.projectId, have: inst?.mods.find(x => x.projectId === d.projectId) }))
  const dependents = rec && inst ? inst.mods.filter(x => x.projectId !== hit.id && x.needs?.includes(hit.id)) : []
  const open2 = (v: ProjVersion) => { setOpen(o => (o === v.id ? null : v.id)); loadChg(v) }
  return (
    <div className="dr wide" role="dialog" aria-label={hit.title}>
      <div className="dhead"><Thumb src={hit.icon} name={hit.title} size={56} /><div className="dt"><h3>{hit.title}</h3><span className="st">{proj?.author || hit.author || 'Yayıncı bilgisi yok'} · <Ic n="download" size={12} /> {fmt.format(proj?.downloads ?? hit.downloads)} · <Ic n="star" size={12} /> {fmt.format(proj?.follows ?? hit.follows)}</span></div><button className="fc" onClick={onClose} aria-label="Kapat"><Ic n="x" size={14} /> Kapat</button></div>
      <p className="ddesc seltxt">{hit.desc || proj?.desc || ''}</p>
      {rec && inst ? <div className="inst mine"><h5>Bu profilde kurulu</h5>
        <div className="mine-h"><i className={'bdg ' + (rec.enabled ? 'ok' : 'off')}>{rec.enabled ? 'Etkin' : 'Devre dışı'}</i><span className="st">Profil: <b>{inst.name}</b> · MC {inst.mc} · {LN[inst.loader] ?? inst.loader}</span></div>
        <div className="kv"><span>Kurulu sürüm</span><b>{rec.version || '?'}{instVer ? ` · ${TYPE_TR[instVer.type]} · ${instVer.date}` : ''}</b></div>
        <div className="kv"><span>Uyumluluk (kurulu sürüm)</span><b>{instVer ? `${mcText(instVer.mc)} · ${instVer.loaders.map(l => LN[l] ?? l).join('/')}` : 'sürüm bilgisi alınamadı'}</b></div>
        <div className="kv"><span>Dosya</span><b className="seltxt">{rec.file}{rec.enabled ? '' : '.disabled'}{typeof fsize === 'number' ? ` · ${fmtBytes(fsize)}` : fsize === null ? ' · dosya bulunamadı' : ''}</b></div>
        {act.locked && <div className="cmsg warn"><Ic n="info" size={15} /><span>Oyun hazırlanırken veya çalışırken mod değişikliği yapılamaz.</span></div>}
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn g sm" disabled={act.locked} onClick={() => void act.toggle(rec)}>{rec.enabled ? 'Devre dışı bırak' : 'Etkinleştir'}</button>
          <button className="btn g sm" disabled={act.locked} onClick={() => void act.remove(rec)}><Ic n="trash" size={13} /> Kaldır</button>
          <button className="btn g sm" disabled={upd === 'loading'} onClick={() => void doCheck()}><Ic n="refresh" size={13} /> {upd === 'loading' ? 'Kontrol ediliyor…' : 'Güncellemeyi kontrol et'}</button></div>
        {upd && upd !== 'loading' && (upd.status === 'update' && upd.latest ? <div className="cmsg ok"><Ic n="check" size={15} /><span>Uyumlu güncelleme mevcut: <b>{rec.version} → {upd.latest.number}</b> ({TYPE_TR[upd.latest.type as 'release'] ?? upd.latest.type} · {upd.latest.date}){upd.missingDeps?.length ? ` · kurulacak bağımlılıklar: ${upd.missingDeps.map(d => d.title).join(', ')}` : ''}</span><button className="btn sm" disabled={act.locked} onClick={() => void act.change(rec, { id: upd.latest!.id, number: upd.latest!.number, deps: upd.missingDeps?.map(d => d.title) })}>Güncelle</button></div>
          : upd.status === 'current' ? <div className="cmsg ok"><Ic n="check" size={15} /><span>Güncel: profilinle uyumlu daha yeni bir sürüm yok.</span></div>
          : upd.status === 'none' ? <div className="cmsg warn"><Ic n="info" size={15} /><span>Güncelleme bulunamadı: bu profille uyumlu sürüm listelenmedi.</span></div>
          : upd.status === 'unverified' ? <div className="cmsg warn"><Ic n="info" size={15} /><span>Uyumluluk doğrulanamadı: kurulu sürümün bilgisi alınamadığı için “daha yeni” denemiyor.</span></div>
          : <div className="cmsg bad"><Ic n="warn" size={15} /><span>Güncelleme kontrolü başarısız ({upd.kind === 'network' ? 'bağlantı yok' : upd.message}). Bu, modun güncel olduğu anlamına gelmez.</span></div>)}
      </div> : <div className="inst"><h5>Kurulum</h5>
        {kind !== 'modpack' && <div className="pf-row"><span>Hedef profil</span>{insts.length ? <Select className="fw" value={inst?.id ?? ''} options={iopts} onChange={onSelect} /> : <p className="st" style={{ margin: 0 }}>Henüz profil yok.</p>}</div>}
        {kind === 'modpack' && <p className="st">Paket yeni bir profil olarak kurulur; her sürüm kendi Minecraft sürümü ve yükleyicisiyle gelir.</p>}
        {compat.s === 'loading' && <Skeleton h={40} r={12} />}
        {compat.s === 'err' && <div className="cmsg bad"><Ic n="warn" size={15} /><span>{compat.kind === 'network' ? 'İnternet bağlantısı yok veya Modrinth’e ulaşılamıyor.' : compat.kind === 'ratelimit' ? 'Modrinth istek sınırına ulaşıldı; biraz bekleyip tekrar dene.' : 'Modrinth hatası: ' + compat.msg}</span><button className="btn g sm" onClick={() => setRetry(x => x + 1)}>Tekrar dene</button></div>}
        {compat.s === 'ok' && cv.length > 0 && <>
          <div className="cmsg ok"><Ic n="check" size={15} /><span>{compat.total} uyumlu sürüm{kind === 'mod' && inst ? ` (MC ${inst.mc} · ${LN[inst.loader]})` : inst && kind !== 'modpack' ? ` (MC ${inst.mc})` : ''}</span></div>
          <Select className="fw" value={sel} options={vopts} onChange={setSel} searchable={vopts.length > 10} renderValue={o => o ? <>{o.label}<small className="mu">{o.hint}</small></> : null} />
          {kind === 'datapack' && inst && (worlds.length ? <Select className="fw" value={world} options={worlds.map(w => ({ value: w, label: w }))} onChange={setWorld} /> : <p className="st" style={{ margin: 0 }}>Bu profilde henüz dünya yok; önce oyunda bir dünya oluştur.</p>)}
          {kind === 'mod' && deps.some(d => d.type === 'required') && <p className="st" style={{ margin: 0 }}>Gerekli bağımlılıklar otomatik kurulur: {deps.filter(d => d.type === 'required').map(d => d.name).join(', ')}</p>}
        </>}
        {compat.s === 'ok' && !cv.length && kind !== 'modpack' && inst && <div className="cmsg warn"><Ic n="info" size={15} /><span>Bu içeriğin MC {inst.mc}{kind === 'mod' ? ` · ${LN[inst.loader]}` : ''} ile uyumlu sürümü yok (arama tüm sürümlerde yapıldı). “Sürümler” sekmesinden diğer sürümleri inceleyebilirsin.</span></div>}
        {compat.s === 'ok' && !cv.length && kind === 'modpack' && <div className="cmsg warn"><Ic n="info" size={15} /><span>Kurulabilir paket sürümü yok.</span></div>}
        {kind === 'mod' && inst?.loader === 'vanilla' && <div className="cmsg warn"><Ic n="info" size={15} /><span>Vanilla profilde mod kurulamaz; Fabric, Forge, NeoForge veya Quilt profili seç.</span></div>}
        <button className="btn" disabled={busy || installed || !sel || compat.s !== 'ok' || !cv.length || (kind !== 'modpack' && !inst) || (kind === 'mod' && inst?.loader === 'vanilla') || (kind === 'datapack' && !world)} onClick={() => void doInstall(sel)}>{installed ? 'KURULU ✓' : busy ? 'KURULUYOR…' : kind === 'modpack' ? 'PROFİL OLARAK KUR' : 'KUR'}</button>
      </div>}
      {err && <ErrorState title={err.kind === 'network' ? 'Bağlantı yok' : 'Ayrıntılar alınamadı'} text={err.msg} onRetry={() => setRetry(x => x + 1)} />}
      {!proj && !err && <div className="dsk"><Skeleton h={14} /><Skeleton h={14} w="80%" /><Skeleton h={120} r={12} /></div>}
      {proj && <>
        <Tabs tabs={[['gen', 'Genel bakış'], ['sur', `Sürümler (${proj.versions.length})`], ['bag', 'Bağımlılıklar'], ['gal', `Galeri (${proj.gallery.length})`], ['not', 'Değişiklik günlüğü'], ['lis', 'Lisans ve bağlantılar']]} value={tab} onChange={setTab} className="dtabs" />
        {tab === 'gen' && <div className="dpane">{proj.body ? <><Markdown text={proj.body} maxChars={more ? undefined : 1800} onLink={u => void openLink(u)} />{proj.body.length > 1800 && <a className="lnk" onClick={() => setMore(m => !m)}>{more ? 'Daha az göster' : 'Tamamını göster'}</a>}</> : <p className="st">Açıklama yok.</p>}
          <div className="chips">{proj.categories.filter(c => CAT_TR[c]).map(c => <span key={c}>{CAT_TR[c]}</span>)}</div></div>}
        {tab === 'sur' && <div className="dpane">
          <div className="seg2" role="radiogroup" aria-label="Sürüm görünümü"><button role="radio" aria-checked={mode === 'compat'} className={mode === 'compat' ? 'on' : ''} onClick={() => setMode('compat')}>Uyumlu sürümler ({compat.s === 'ok' ? compat.total : '…'})</button><button role="radio" aria-checked={mode === 'all'} className={mode === 'all' ? 'on' : ''} onClick={() => setMode('all')}>Tüm sürümler ({proj.versions.length})</button></div>
          <div className="vfil"><div className="srch sm"><Ic n="search" size={14} /><input value={f.q} onChange={e => setF({ ...f, q: e.target.value })} placeholder="Sürüm ara…" aria-label="Sürüm ara" /></div>
            <Select className="sm" value={f.mc} options={mcOpts} onChange={v => setF({ ...f, mc: v })} searchable minWidth={200} />{kind === 'mod' && <Select className="sm" value={f.loader} options={ldOpts} onChange={v => setF({ ...f, loader: v })} />}
            <Select className="sm" value={f.type} options={[{ value: '', label: 'Tüm türler' }, { value: 'release', label: 'Kararlı' }, { value: 'beta', label: 'Beta' }, { value: 'alpha', label: 'Alfa' }]} onChange={v => setF({ ...f, type: v })} /></div>
          {mode === 'compat' && compat.s === 'ok' && !compat.total && <Empty icon="info" title="Uyumlu sürüm yok" text="“Tüm sürümler”e geçerek diğer sürümleri inceleyebilirsin." />}
          {!list.length && !(mode === 'compat' && compat.s === 'ok' && !compat.total) && <Empty icon="search" title="Eşleşen sürüm yok" />}
          {list.slice(0, page * 30).map(v => { const ok = isCompat(v), isI = installedVer(v), ps = ok ? [] : profsFor(v); return (
            <div key={v.id} className={'ver2' + (open === v.id ? ' open' : '') + (ok ? '' : ' inc')}>
              <button className="vsum" onClick={() => open2(v)} aria-expanded={open === v.id}><b>{v.number}</b><span className={'vt ' + v.type}>{TYPE_TR[v.type]}</span>{v.id === (compat.s === 'ok' ? compat.rec : '') && <i className="bdg lt">Önerilen</i>}{isI && <i className="bdg ok">Kurulu</i>}<span className="vm">{mcText(v.mc)} · {v.loaders.map(l => LN[l] ?? l).join('/')} · {v.date}</span><i className={'okb' + (ok ? '' : ' no')}>{ok ? 'uyumlu' : 'uyumsuz'}</i></button>
              {open === v.id && <div className="vb">
                {(v.changelog || chg[v.id]) ? <Markdown text={v.changelog || chg[v.id]} maxChars={2400} onLink={u => void openLink(u)} /> : <p className="st">{chg[v.id] === undefined ? '' : 'Değişiklik notu yükleniyor…'}</p>}
                {v.deps.length > 0 && <div className="deps"><b>Bağımlılıklar</b>{v.deps.map(d => <span key={d.projectId + d.type} className={'dep ' + d.type}>{proj.depNames[d.projectId] ?? d.projectId} · {DEP_TR[d.type] ?? d.type}</span>)}</div>}
                {ok ? (rec ? (isI ? <span className="st">Bu profilde kurulu olan sürüm</span> : <button className="btn g sm" disabled={act.locked} onClick={() => void act.change(rec, { id: v.id, number: v.number, older: !!instVer && v.date < instVer.date, deps: v.deps.filter(d => d.type === 'required' && !inst?.mods.some(x => x.projectId === d.projectId)).map(d => proj.depNames[d.projectId] ?? d.projectId) })}>Bu sürüme geç</button>) : <button className="btn g sm" disabled={busy || isI || (kind === 'datapack' && !world) || !inst && kind !== 'modpack'} onClick={() => void doInstall(v.id)}>{isI ? 'Kurulu' : 'Bu sürümü kur'}</button>) : <div className="incm">
                  <p className="st">Bu sürüm seçili profille ({inst ? `MC ${inst.mc}${kind === 'mod' ? ' · ' + LN[inst.loader] : ''}` : 'profil yok'}) uyumlu değil; yalnızca incelenebilir.</p>
                  <div className="row" style={{ flexWrap: 'wrap' }}><button className="btn g sm" onClick={() => setPreset({ name: `${hit.title} ${v.mc[0] ?? ''}`.trim().slice(0, 40), loader: kind === 'mod' ? v.loaders.find(l => ['fabric', 'quilt', 'forge', 'neoforge'].includes(l)) : undefined, mc: v.mc[0] })}>Uygun profil oluştur</button>
                    {ps.length > 0 && <Select className="sm" value="" placeholder="Uyumlu profile geç…" options={ps.map(i => ({ value: i.id, label: i.name, hint: `${i.mc} · ${LN[i.loader] ?? i.loader}` }))} onChange={id => { onSelect(id); setSel(v.id) }} />}</div></div>}
              </div>}
            </div>) })}
          {list.length > page * 30 && <button className="btn g" style={{ width: '100%' }} onClick={() => setPage(p => p + 1)}>DAHA FAZLA GÖSTER ({page * 30}/{list.length})</button>}
        </div>}
        {tab === 'bag' && <div className="dpane">{(rec || selV) ? <>
          <p className="st">{rec ? <>Kurulu sürüm: <b>{rec.version || '?'}</b>{!instVer && rec.needs === undefined ? ' · bağımlılık bilgisi doğrulanamadı (eski kayıt)' : ''}</> : <>Seçili sürüm: <b>{selV!.number}</b></>}</p>
          {deps.length ? deps.map(d => <div key={d.projectId + d.type} className="dprow"><b>{d.name}</b><span className={'dep ' + d.type}>{DEP_TR[d.type] ?? d.type}</span>
            {d.have ? <i className={'bdg ' + (d.have.enabled ? 'ok' : 'off')}>{d.have.enabled ? 'Kurulu' : 'Devre dışı'}</i> : d.type === 'required' ? (rec ? <><i className="bdg bad">Eksik</i><button className="btn g sm" disabled={act.locked || !inst} onClick={() => void t.mods.install(inst!.id, d.projectId).then(r => { if (r.ok) { onInst(r.instance); toast(`Kuruldu: ${r.installed.join(', ') || d.name}`) } else toast(r.error) })}>Kur</button></> : kind === 'mod' ? <i className="bdg nw">Otomatik kurulacak</i> : null) : d.type === 'optional' ? <i className="bdg">Kurulu değil (isteğe bağlı)</i> : null}
            {d.type === 'incompatible' && d.have && <i className="bdg bad">Çakışıyor!</i>}</div>) : <Empty icon="link" title="Bağımlılık yok" />}
          {rec && <><h5 style={{ marginTop: 10 }}>Bu moda bağımlı kurulu modlar</h5>{dependents.length ? dependents.map(x => <div key={x.projectId} className="dprow"><b>{x.title}</b><i className={'bdg ' + (x.enabled ? 'ok' : 'off')}>{x.enabled ? 'Etkin' : 'Devre dışı'}</i></div>) : <p className="st" style={{ margin: 0 }}>Bilinen bağımlı mod yok{inst?.mods.some(x => x.needs === undefined && !x.projectId.startsWith('file-')) ? ' (bazı eski kayıtların bağımlılık bilgisi doğrulanamadı)' : ''}.</p>}</>}
        </> : <Empty icon="link" title="Önce bir sürüm seç" />}</div>}
        {tab === 'gal' && <div className="dpane">{proj.gallery.length ? <div className="gal">{proj.gallery.map(x => <button key={x.url} className="gi" onClick={() => setShot(x.url)}><img alt={x.title} src={x.url} loading="lazy" decoding="async" /></button>)}</div> : <Empty icon="box" title="Galeri yok" />}</div>}
        {tab === 'not' && <div className="dpane">{selV ? <><Select className="fw" value={sel} options={(proj.versions.slice(0, 200)).map(v => ({ value: v.id, label: v.number, hint: v.date }))} onChange={v => { setSel(v); const x = proj.versions.find(y => y.id === v); if (x) loadChg(x) }} searchable /><div style={{ height: 10 }} />{selV.changelog || chg[selV.id]?.trim() ? <Markdown text={selV.changelog || chg[selV.id]} onLink={u => void openLink(u)} /> : <p className="st">{chg[selV.id] === undefined && !selV.changelog ? <button className="btn g sm" onClick={() => loadChg(selV)}>Değişiklik notunu yükle</button> : 'Bu sürüm için değişiklik notu yok.'}</p>}</> : <Empty icon="info" title="Önce bir sürüm seç" />}</div>}
        {tab === 'lis' && <div className="dpane"><div className="kv"><span>Lisans</span><b>{proj.license || 'belirtilmemiş'}</b></div>
          {kind === 'mod' && <div className="kv"><span>İstemci / Sunucu</span><b>{SIDE[proj.client] ?? '—'} / {SIDE[proj.server] ?? '—'}</b></div>}
          {proj.loaders.length > 0 && <div className="kv"><span>Yükleyiciler</span><b>{proj.loaders.map(l => LN[l] ?? l).join(', ')}</b></div>}
          <div className="kv"><span>Minecraft sürümleri</span><b title={proj.gameVersions.join(', ')}>{proj.gameVersions.length ? `${proj.gameVersions[proj.gameVersions.length - 1]} … ${proj.gameVersions[0]} (${proj.gameVersions.length})` : '—'}</b></div>
          <div className="row" style={{ flexWrap: 'wrap', marginTop: 10 }}><button className="btn g sm" onClick={() => void openLink(`https://modrinth.com/${proj.type === 'resourcepack' ? 'resourcepack' : proj.type || 'mod'}/${proj.slug}`)}><Ic n="link" size={13} /> Modrinth sayfası</button>{proj.links.map(l => <button key={l.url} className="btn g sm" onClick={() => void openLink(l.url)}>{l.label}</button>)}</div></div>}
      </>}
      {shot && <Modal onClose={() => setShot(null)} width={900} label="Görsel"><img className="shot" alt="" src={shot} /><div className="acts"><button className="btn g" onClick={() => setShot(null)}>Kapat</button></div></Modal>}
      {preset && <ProfileForm g={g} preset={preset} toast={toast} onClose={() => setPreset(null)} onSaved={i => { onInst(i); onSelect(i.id); setPreset(null); toast(`“${i.name}” oluşturuldu.`) }} />}
    </div>
  )
}

// ---------- Liste satırı ----------
const Row = memo(function Row({ h, desc, mark, onOpen }: { h: ModHit; desc: string; mark: 'on' | 'off' | null; onOpen: (h: ModHit) => void }) {
  return (
    <div className="mrow2" role="button" tabIndex={0} onClick={() => onOpen(h)} onKeyDown={e => { if (e.key === 'Enter') onOpen(h) }}>
      <Thumb src={h.icon} name={h.title} size={56} />
      <div className="mbody"><div className="mtop"><b>{h.title}</b><span className="mauth">{h.author}</span></div>
        <p className="mdesc">{desc}</p>
        <div className="chips">{h.loaders.slice(0, 3).map(l => <span key={l}>{LN[l] ?? l}</span>)}{h.cats.filter(c => CAT_TR[c]).slice(0, 3).map(c => <span key={c}>{CAT_TR[c]}</span>)}</div></div>
      <div className="mside"><span className="st" title="İndirme sayısı"><Ic n="download" size={12} /> {fmt.format(h.downloads)}</span>{mark && <i className={'bdg ' + (mark === 'on' ? 'ok' : 'off')}>{mark === 'on' ? 'Kurulu' : 'Devre dışı'}</i>}<button className={'btn' + (mark ? ' g' : '')} onClick={e => { e.stopPropagation(); onOpen(h) }}>{mark ? 'YÖNET' : 'İNCELE'}</button></div>
    </div>
  )
})

// ---------- Kurulu içerik ----------
const backfilled = new Set<string>() // oturum başına profil başına bir kez (kontrolsüz API isteği yok)
function Installed({ inst, toast, put, locked, onOpen }: { inst: Inst; toast: (m: string) => void; put: (i: Inst) => void; locked: boolean; onOpen: (m: ModRec) => void }) {
  const t = window.tank!, act = modActions(inst, put, toast, locked), [busy, setBusy] = useState<string | null>(null), [checked, setChecked] = useState(false)
  const [upd, setUpd] = useState<ModUpdate[]>([]), [cu, setCu] = useState<{ kind: string; projectId: string; world?: string; from: string; to: string }[]>([]), [pk, setPk] = useState<PackCheck | null>(null), [unk, setUnk] = useState(0)
  useEffect(() => { setUpd([]); setCu([]); setPk(null); setChecked(false); setUnk(0) }, [inst.id])
  // v0.1.9 öncesi kayıtların bağımlılık bilgisi (needs) proje/sürüm kimliklerinden doğrulanarak bir kez tamamlanır
  useEffect(() => { if (backfilled.has(inst.id) || !inst.mods.some(m => m.needs === undefined && !m.projectId.startsWith('file-'))) return; backfilled.add(inst.id); t.mods.backfill(inst.id).then(r => { if (r.ok) { put(r.instance); setUnk(r.unknown) } }) }, [inst.id])
  const check = async () => {
    setBusy('check'); const [a, b] = await Promise.all([t.mods.check(inst.id), t.cont.check(inst.id)]); setBusy(null)
    if (!a.ok) return toast(a.error); if (!b.ok) return toast(b.error)
    setUpd(a.updates); setCu(b.updates); setChecked(true); const n = a.updates.length + b.updates.length, f = a.failed + b.failed
    toast(n ? `${n} güncelleme var.` : f ? `${f} öğe kontrol edilemedi; kalanlar güncel değil, “bilinmiyor”.` : 'Her şey güncel.')
  }
  const same = (a: { kind: string; projectId: string; world?: string }, c: ContentRec) => a.kind === c.kind && a.projectId === c.projectId && a.world === c.world
  const updCont = async (c: ContentRec) => { setBusy(c.projectId + c.kind); const r = await t.cont.update(inst.id, c.kind, c.projectId, c.world); setBusy(null); if (r.ok) { put(r.instance); setCu(u => u.filter(x => !same(x, c))) } else toast(r.error) }
  const rmCont = async (c: ContentRec) => { if (!(await confirmDialog({ title: `“${c.title}” kaldırılsın mı?`, ok: 'Kaldır', danger: true }))) return; const r = await t.cont.remove(inst.id, c.kind, c.projectId, c.world); if (r.ok) put(r.instance); else toast(r.error) }
  const packChk = async () => { setBusy('pack'); const r = await t.pack.check(inst.id); setBusy(null); if (r.ok) { setPk(r); if (!r.latest) toast('Paket güncel.') } else toast(r.error) }
  const packUpd = async () => {
    if (!pk?.latest || !(await confirmDialog({ title: `Paket ${pk.latest.number} sürümüne güncellensin mi?`, text: 'Eski paket dosyaları değişir; senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur.', ok: 'Güncelle' }))) return
    setBusy('pack'); const r = await t.pack.update(inst.id, pk.latest.id); setBusy(null); if (r.ok) { put(r.instance); setPk(null); toast('Paket güncellendi.') } else toast(r.error)
  }
  const ident = async () => { setBusy('ident'); const r = await t.pack.identify(inst.id); setBusy(null); if (r.ok) { put(r.instance); toast('Paket modları tanındı.') } else toast(r.error) }
  const unknown = inst.mods.filter(m => m.projectId.startsWith('file-')).length
  const missing = (m: ModRec) => (m.needs ?? []).filter(n => !inst.mods.some(x => x.projectId === n && x.enabled)) // eksik veya etkin olmayan zorunlu bağımlılıklar
  const nameOf = (id: string) => inst.mods.find(x => x.projectId === id)?.title ?? id
  const status = (m: ModRec, u: unknown) => !m.enabled ? <i className="bdg off">Devre dışı</i> : u ? <i className="bdg nw">Güncelleme var</i> : checked ? <i className="bdg lt">Güncel</i> : <i className="bdg ok">Etkin</i>
  return (<>
    <div className="tools"><button className="btn g" disabled={busy === 'check' || (!inst.mods.length && !inst.content?.length)} onClick={() => void check()}><Ic n="refresh" size={14} /> {busy === 'check' ? 'KONTROL EDİLİYOR…' : 'GÜNCELLEMELERİ KONTROL ET'}</button>
      {inst.pack && <button className="btn g" disabled={busy === 'pack'} onClick={() => void packChk()}>PAKET GÜNCELLEMESİNİ DENETLE</button>}
      {unknown > 0 && <button className="btn g" disabled={busy === 'ident'} onClick={() => void ident()}>MODLARI TANI ({unknown})</button>}</div>
    {locked && <div className="cmsg warn"><Ic n="info" size={15} /><span>Oyun hazırlanırken veya çalışırken mod değişikliği yapılamaz.</span></div>}
    {unk > 0 && <p className="st" style={{ margin: '0 0 8px' }}>{unk} modun bağımlılık bilgisi doğrulanamadı (eski kayıt veya bağlantı sorunu); bu modlar için bağımlılık uyarıları eksik olabilir.</p>}
    {pk?.latest && <div className="lodp"><div className="mt"><b>Paket güncellemesi var: {pk.current.number || 'mevcut'} → {pk.latest.number}</b><span style={{ whiteSpace: 'normal' }}>Senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur.</span></div><button className="btn" disabled={busy === 'pack'} onClick={() => void packUpd()}>GÜNCELLE</button></div>}
    {!inst.mods.length && !inst.content?.length && <Empty icon="mods" title="Bu profilde henüz içerik yok" text="Diğer sekmelerden mod, shader, kaynak veya veri paketi kurabilirsin." />}
    {inst.mods.map(m => { const u = upd.find(x => x.projectId === m.projectId), miss = missing(m), local = m.projectId.startsWith('file-'); return (
      <div className={'mrow2 inrow' + (m.enabled ? '' : ' dis')} key={m.projectId}>
        <div className="dimable clk" role="button" tabIndex={0} title="Ayrıntıları aç" onClick={() => onOpen(m)} onKeyDown={e => { if (e.key === 'Enter') onOpen(m) }}><Thumb src={m.icon} name={m.title} size={48} />
          <div className="mbody"><div className="mtop"><b>{m.title}</b>{status(m, u)}{local && <i className="bdg" title="Modrinth ile eşleşmedi: güncelleme ve sürüm değiştirme kapalı">Yerel</i>}{m.dep && <i className="bdg">bağımlılık</i>}{m.pack && <i className="bdg">paket</i>}{miss.length > 0 && <i className="bdg bad" title={miss.map(nameOf).join(', ')}>Eksik bağımlılık: {miss.map(nameOf).slice(0, 2).join(', ')}{miss.length > 2 ? '…' : ''}</i>}</div>
            <p className="mdesc">{m.version ? `Sürüm ${m.version} · ` : ''}{m.file}{m.enabled ? '' : '.disabled'}</p>{u && <span className="upb">{u.from} → {u.to}</span>}</div></div>
        <div className="mside row">{u && <button className="btn" disabled={locked || busy === m.projectId} onClick={() => void act.change(m, { id: '', number: u.to }).then(ok => { if (ok) setUpd(x => x.filter(y => y.projectId !== m.projectId)) })}>GÜNCELLE</button>}<Toggle on={m.enabled} onChange={() => void act.toggle(m)} label={m.enabled ? 'Devre dışı bırak' : 'Etkinleştir'} disabled={locked} /><button className="btn g sm" disabled={locked} onClick={() => void act.remove(m)}><Ic n="trash" size={14} /> Kaldır</button></div>
      </div>) })}
    {(inst.content ?? []).map(c => { const u = cu.find(x => same(x, c)); return (
      <div className="mrow2 inrow" key={c.kind + c.projectId + (c.world ?? '')}>
        <div className="dimable"><Thumb src={c.icon} name={c.title} size={48} /><div className="mbody"><div className="mtop"><b>{c.title}</b><i className="bdg">{CK_TR[c.kind]}{c.world ? ` · ${c.world}` : ''}</i>{u ? <i className="bdg nw">Güncelleme var</i> : checked ? <i className="bdg lt">Güncel</i> : null}</div><p className="mdesc">{c.version ? `Sürüm ${c.version} · ` : ''}{c.file}</p>{u && <span className="upb">{u.from} → {u.to}</span>}</div></div>
        <div className="mside row">{u && <button className="btn" disabled={busy === c.projectId + c.kind} onClick={() => void updCont(c)}>GÜNCELLE</button>}<button className="btn g sm" onClick={() => void rmCont(c)}><Ic n="trash" size={14} /> Kaldır</button></div>
      </div>) })}
  </>)
}
// Modrinth ile eşleşmeyen (yerel) mod: yalnızca yerelde doğrulanabilen bilgi ve yönetim
function LocalMod({ m, inst, act, onClose }: { m: ModRec; inst: Inst; act: ReturnType<typeof modActions>; onClose: () => void }) {
  const [size, setSize] = useState<number | null | undefined>(undefined)
  useEffect(() => { window.tank?.mods.fsize(inst.id, m.projectId).then(r => setSize(r.ok ? r.size : null)) }, [m.projectId, m.enabled])
  return <Modal onClose={onClose} width={520} label={m.title} closable>
    <h3 style={{ margin: 0 }}>{m.title}</h3>
    <div className="cmsg warn"><Ic n="info" size={15} /><span>Bu mod Modrinth ile eşleştirilemedi (elle eklenmiş veya eski kayıt). Güncelleme ve sürüm değiştirme kapalı; dosya adından tahmin edilerek eşleştirme yapılmaz.</span></div>
    <div className="kv"><span>Durum</span><b>{m.enabled ? 'Etkin' : 'Devre dışı'}</b></div><div className="kv"><span>Dosya</span><b className="seltxt">{m.file}{m.enabled ? '' : '.disabled'}</b></div>
    <div className="kv"><span>Boyut</span><b>{typeof size === 'number' ? fmtBytes(size) : size === null ? 'dosya bulunamadı' : '…'}</b></div><div className="kv"><span>Profil</span><b>{inst.name} · MC {inst.mc} · {LN[inst.loader] ?? inst.loader}</b></div>
    <div className="acts"><button className="btn g" disabled={act.locked} onClick={() => void act.toggle(m)}>{m.enabled ? 'Devre dışı bırak' : 'Etkinleştir'}</button><button className="btn g" disabled={act.locked} onClick={() => void act.remove(m).then(onClose)}>Kaldır</button></div>
  </Modal>
}

export default function ModLibrary({ toast, g, p, query }: { toast: (m: string) => void; g: Game; p: Profiles; query?: { q: string; n: number } }) {
  const api = window.tank?.mods
  const { insts, setInsts, selId, setSelId } = p
  const inst = insts?.find(i => i.id === selId) ?? insts?.[0]
  const [tab, setTab] = useState<Tab>('mod'), [view, setViewS] = useState<View>(saved.mod ?? DEF)
  const [hits, setHits] = useState<ModHit[]>([]), [total, setTotal] = useState(0), [loading, setLoading] = useState(true), [err, setErr] = useState<{ msg: string; kind?: string } | null>(null), [cats, setCats] = useState<string[]>([])
  const [hitsKey, setHitsKey] = useState(''), [detail, setDetail] = useState<ModHit | null>(null), [localMod, setLocalMod] = useState<ModRec | null>(null), [form, setForm] = useState(false), [provs, setProvs] = useState<ProviderInfo[]>([]), [, setTr] = useState(0), [hitsQ, setHitsQ] = useState('')
  const seq = useRef(latest()), hold = useRef<HTMLElement | null>(null)
  const setView = (v: Partial<View>) => setViewS(o => { const n = { ...o, ...v }; saved[tab] = n; return n })
  useEffect(() => { window.tank?.prov.list().then(r => { if (r.ok) setProvs(r.providers) }) }, [])
  useEffect(() => () => { const m = document.querySelector('.body'); if (m) scrolls[tabRef.current] = m.scrollTop }, [])
  const tabRef = useRef<Tab>('mod'); tabRef.current = tab
  const switchTab = (k: Tab) => { if (k === tab) return; const m = document.querySelector('.body'); // aktif sekmeye tekrar tıklamak hiçbir şeyi sıfırlamaz
 if (m) scrolls[tab] = m.scrollTop; saved[tab] = view; setTab(k); setViewS(saved[k] ?? DEF); setHits([]); setErr(null); requestAnimationFrame(() => { const mm = document.querySelector('.body'); if (mm) mm.scrollTop = scrolls[k] ?? 0 }) }
  useEffect(() => { if (query?.q) { saved.mod = { ...(saved.mod ?? DEF), q: query.q, cat: '' }; setTab('mod'); setViewS(saved.mod) } }, [query?.n])
  useEffect(() => { if (tab === 'installed' || !api) return; const c = catCache.get(tab); if (c) { setCats(c); return } setCats([]); api.categories(tab).then(r => { if (r.ok) { const v = r.categories.filter(x => CAT_TR[x]); catCache.set(tab, v); setCats(v) } }) }, [tab])
  const scope = view.compat && tab !== 'modpack' && inst ? `${inst.mc}|${tab === 'mod' ? inst.loader : ''}` : ''
  const key = `${tab}|${view.q}|${view.cat}|${view.sort}|${scope}`
  const run = (offset: number, force = false) => {
    if (!api || tab === 'installed') return
    const rk = key
    const cur = seq.current.begin(), c = view.compat && tab !== 'modpack' ? inst : undefined
    api.search({ query: view.q, type: tab, mc: c?.mc, loader: c && tab === 'mod' && c.loader !== 'vanilla' ? c.loader : undefined, category: view.cat || undefined, sort: view.sort, offset, provider: 'modrinth' }).then(r => {
      if (!cur()) return // geç gelen eski yanıt yeni sonuçların üzerine yazmaz
      setLoading(false)
      if (!r.ok) { setErr({ msg: r.error, kind: r.kind }); return }
      setErr(null); setTotal(r.total); setHitsQ(view.q); setHitsKey(rk)
      if (offset) setHits(h => { const n = [...h, ...r.hits]; searchCache.set(key, { hits: n, total: r.total }); return n }); else { setHits(r.hits); searchCache.set(key, { hits: r.hits, total: r.total }) }
    })
    void force
  }
  useEffect(() => {
    if (tab === 'installed') return
    const hit = searchCache.get(key)
    if (hit) { setHits(hit.v.hits); setTotal(hit.v.total); setHitsQ(view.q); setHitsKey(key); setLoading(false); setErr(null); if (hit.fresh) return } else setLoading(true)
    const delay = hit ? 0 : view.q ? 180 : 0 // yazarken kısa bekleme; sekme/kategori/sıralama değişiminde bekleme yok
    const tm = setTimeout(() => run(0), delay); return () => clearTimeout(tm)
  }, [key])
  // Açıklama çevirisi arka planda: arayüz beklemez; sonuçlar geldikçe yerinde güncellenir
  useEffect(() => {
    const need = [...new Set(hits.map(h => h.desc).filter(d => d && !trCache.has(d)))].slice(0, 24); if (!need.length) return; let alive = true
    window.tank?.tr.many(need).then(r => { if (!alive || !r.ok) return; for (const d of need) trCache.set(d, r.map[d] ?? d); if (trCache.size > 600) trCache.delete(trCache.keys().next().value as string); setTr(x => x + 1) })
    return () => { alive = false }
  }, [hits])
  if (!api) return <section className="view on"><PageHead title="Mod Kütüphanesi" sub="Mod kütüphanesi yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  const put = (i: Inst) => setInsts(l => (l ? (l.some(x => x.id === i.id) ? l.map(x => (x.id === i.id ? i : x)) : [...l, i]) : [i]))
  const kind: Kind | null = tab === 'installed' ? null : tab
  const markOf = (h: ModHit): 'on' | 'off' | null => { if (!inst) return null; if (tab === 'mod') { const m = inst.mods.find(x => x.projectId === h.id); return m ? (m.enabled ? 'on' : 'off') : null } if (tab === 'modpack') return null; return inst.content?.some(r => r.kind === tab && r.projectId === h.id) ? 'on' : null }
  // Anlık önizleme: yeni sonuçlar gelirken mevcut sonuçlar yazılana göre süzülür (ekran boşalmaz)
  const ql = view.q.trim().toLowerCase(), pending = loading && hitsQ !== view.q
  const shown = pending && ql ? hits.filter(h => (h.title + ' ' + h.desc + ' ' + h.author).toLowerCase().includes(ql)) : hits
  const spot = tab !== 'installed' && !view.q && !view.cat && view.sort === 'relevance' ? shown[0] : null
  const rest = spot ? shown.slice(1) : shown, tr = (d: string) => trCache.get(d) ?? d
  const catOpts: Opt[] = [{ value: '', label: 'Tüm kategoriler' }, ...cats.map(c => ({ value: c, label: CAT_TR[c] }))]
  const ls = listStatus({ err: !!err, loading, hitsKey, key, shown: shown.length })
  const iopts: Opt[] = (insts ?? []).map(i => ({ value: i.id, label: i.name, hint: `${i.mc} · ${LN[i.loader] ?? i.loader}` }))
  return (
    <section className="view on mlib">
      <PageHead title="Mod Kütüphanesi" sub="Modrinth’ten mod, mod paketi, shader, kaynak paketi ve veri paketi keşfet; profillerine kur" />
      <div className="pbar">
        {inst ? <><Select className="pbs" value={inst.id} options={iopts} onChange={setSelId} title="Hedef profil" /><span className="chips"><span>MC {inst.mc}</span><span>{LN[inst.loader] ?? inst.loader}{inst.loaderVersion ? ` ${inst.loaderVersion}` : ''}</span><span>{inst.mods.length} mod</span></span></> : <span className="st">{insts ? 'Kurmak için bir profil oluştur.' : 'Yükleniyor…'}</span>}
        <span style={{ flex: 1 }} />
        <Select className="sm" value="modrinth" title="İçerik kaynağı" options={(provs.length ? provs : [{ id: 'modrinth', name: 'Modrinth', available: true }]).map(x => ({ value: x.id, label: `Kaynak: ${x.name}`, hint: x.available ? undefined : 'API anahtarı gerekir', disabled: !x.available }))} onChange={() => {}} />
        <button className="btn" onClick={() => setForm(true)}>+ YENİ PROFİL</button>
      </div>
      <Tabs tabs={TABS.map(([k, v]) => [k, v + (k === 'installed' && inst ? ` (${inst.mods.length + (inst.content?.length ?? 0)})` : '')] as [Tab, string])} value={tab} onChange={switchTab} />
      {tab === 'installed' ? (inst ? <Installed inst={inst} toast={toast} put={put} locked={g.busy || g.live} onOpen={m => (m.projectId.startsWith('file-') ? setLocalMod(m) : setDetail({ id: m.projectId, slug: '', title: m.title, desc: '', icon: m.icon, author: '', downloads: 0, follows: 0, cats: [], loaders: [], cover: null, updated: '', type: 'mod' }))} /> : <Empty icon="folder" title="Henüz profil yok" />) : (<>
        <div className="tools ftools">
          <label className="srch"><Ic n="search" size={15} /><input value={view.q} onChange={e => setView({ q: e.target.value })} placeholder={`${TABS.find(x => x[0] === tab)?.[1]} ara…`} aria-label="Ara" />{view.q && <button className="clr" aria-label="Aramayı temizle" onClick={() => setView({ q: '' })}><Ic n="x" size={13} /></button>}</label>
          {tab !== 'datapack' && <Select value={view.cat} options={catOpts} onChange={v => setView({ cat: v })} searchable={cats.length > 8} minWidth={200} title="Kategori" />}
          <Select value={view.sort} options={SORTS} onChange={v => setView({ sort: v })} minWidth={210} title="Sıralama" />
          {tab !== 'modpack' && inst && <label className="cmp" title="Yalnızca seçili profille uyumlu içerikleri göster"><Toggle on={view.compat} onChange={v => setView({ compat: v })} label="Yalnızca uyumlu içerikler" /><span>Uyumlu <small>MC {inst.mc}{tab === 'mod' && inst.loader !== 'vanilla' ? ` · ${LN[inst.loader]}` : ''}</small></span></label>}
        </div>
        {tab === 'mod' && inst?.loader === 'vanilla' && <p className="notice">Vanilla profilde mod kurulamaz; Fabric, Forge, NeoForge veya Quilt profili seç.</p>}
        <div className={'results' + (loading && shown.length ? ' busy' : '')} aria-busy={loading}>
          {loading && <div className="lbar" aria-hidden="true" />}
          {err && <ErrorState title={err.kind === 'network' ? 'İnternet bağlantısı yok' : err.kind === 'ratelimit' ? 'İstek sınırına ulaşıldı' : 'Sonuçlar alınamadı'} text={err.kind === 'network' ? 'Modrinth’e ulaşılamıyor. Bağlantını kontrol edip tekrar dene.' : err.msg} onRetry={() => { setErr(null); setLoading(true); run(0, true) }} />}
          {ls === 'skeleton' && Array.from({ length: 6 }, (_, i) => <div key={i} className="mrow2 skl"><Skeleton w={56} h={56} r={12} /><div className="mbody"><Skeleton w="40%" h={14} /><Skeleton w="90%" h={12} /><Skeleton w="30%" h={12} /></div></div>)}
          {!err && spot && <FeaturedCard h={spot} desc={tr(spot.desc)} installed={!!markOf(spot)} onOpen={() => setDetail(spot)} />}
          {!err && rest.map(h => <Row key={h.id} h={h} desc={tr(h.desc)} mark={markOf(h)} onOpen={setDetail} />)}
          {ls === 'empty' && <Empty icon="search" title="Sonuç bulunamadı" text={view.compat && tab !== 'modpack' && inst ? 'Uyumluluk filtresini kapatmayı veya aramayı değiştirmeyi dene.' : 'Aramayı veya kategoriyi değiştir.'} action={view.compat && tab !== 'modpack' && inst ? <button className="btn g" onClick={() => setView({ compat: false })}>Uyumluluk filtresini kapat</button> : undefined} />}
          {!err && !loading && shown.length > 0 && hits.length < total && <button className="btn g" style={{ width: '100%' }} onClick={() => run(hits.length)}>DAHA FAZLA YÜKLE ({hits.length}/{total})</button>}
          {!err && <p className="st fnote">Açıklamalar otomatik çevrilir (Ayarlar → Görünüm’den kapatılabilir); çeviri hatalı olabilir. “En çok takip edilen” sıralaması takipçi sayısına dayanır.</p>}
        </div></>)}
      {localMod && inst && <LocalMod m={inst.mods.find(x => x.projectId === localMod.projectId) ?? localMod} inst={inst} act={modActions(inst, put, toast, g.busy || g.live)} onClose={() => setLocalMod(null)} />}
      {detail && <Detail g={g} hit={detail} kind={kind ?? 'mod'} inst={inst} insts={insts ?? []} toast={toast} onClose={() => setDetail(null)} onInst={put} onPack={i => { put(i); setSelId(i.id); setTab('installed') }} onSelect={setSelId} />}
      {form && <ProfileForm g={g} toast={toast} onClose={() => setForm(false)} onSaved={i => { put(i); setSelId(i.id); setForm(false); toast(`“${i.name}” oluşturuldu.`) }} />}
      <span ref={hold as never} hidden />
    </section>
  )
}
