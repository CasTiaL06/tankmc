import { useEffect, useRef, useState } from 'react'
import { scene, Biome } from '../lib/scene'
import PageHead from '../components/PageHead'
import Markdown from '../components/Markdown'
import ProfileForm from '../components/ProfileForm'
import { CAT_TR, DEP_TR, LN, SIDE } from '../lib/labels'
import type { Game } from '../lib/useGame'
import type { Profiles } from '../lib/useProfiles'

type Kind = 'mod' | 'modpack' | 'shader' | 'resourcepack' | 'datapack'
type Tab = Kind | 'installed'
const TABS: [Tab, string][] = [['mod', 'Modlar'], ['modpack', 'Mod Paketleri'], ['shader', 'Shader’lar'], ['resourcepack', 'Kaynak Paketleri'], ['datapack', 'Veri Paketleri'], ['installed', 'Kurulu']]
const SORTS: [string, string][] = [['relevance', 'İlgililik'], ['downloads', 'Popüler (indirme)'], ['follows', 'Trend (en çok takip edilen)'], ['newest', 'Yeni yayınlanan'], ['updated', 'Son güncellenen']]
const TYPE_TR = { release: 'Kararlı', beta: 'Beta', alpha: 'Alfa' }
const CK_TR: Record<string, string> = { shader: 'Shader', resourcepack: 'Kaynak paketi', datapack: 'Veri paketi' }
const BIOMES: Biome[] = ['grass', 'nether', 'end', 'snow', 'desert', 'cave']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const fmt = new Intl.NumberFormat('tr-TR', { notation: 'compact' })

function Thumb({ src, name }: { src: string | null; name: string }) {
  return src ? <img className="th" alt="" src={src} loading="lazy" /> : <div className="th" dangerouslySetInnerHTML={{ __html: scene(hash(name) % 997, BIOMES[hash(name) % 6]) }} />
}
const mcText = (mc: string[]) => `MC ${mc.slice(0, 3).join(', ')}${mc.length > 3 ? ` +${mc.length - 3}` : ''}`

// Ayrıntı paneli: açıklama, görseller, bilgiler, tüm sürümler (değişiklik notu ve bağımlılıklarla) ve kurulum seçenekleri
function Detail({ hit, kind, inst, toast, onClose, onInst, onPack }: { hit: ModHit; kind: Kind; inst: Inst | undefined; toast: (m: string) => void; onClose: () => void; onInst: (i: Inst) => void; onPack: (i: Inst) => void }) {
  const t = window.tank!
  const [proj, setProj] = useState<ModProject | null>(null), [err, setErr] = useState('')
  const [sel, setSel] = useState(''), [busy, setBusy] = useState(false), [worlds, setWorlds] = useState<string[]>([]), [world, setWorld] = useState(''), [more, setMore] = useState(false)
  useEffect(() => { setProj(null); setErr(''); let alive = true; t.mods.detail(hit.id).then(r => { if (!alive) return; if (r.ok) setProj(r.project); else setErr(r.error) }); return () => { alive = false } }, [hit.id])
  useEffect(() => { if (kind === 'datapack' && inst) t.prof.worlds(inst.id).then(r => { if (r.ok) { setWorlds(r.worlds); setWorld(w => (r.worlds.includes(w) ? w : r.worlds[0] ?? '')) } }) }, [kind, inst?.id])
  const ok = (v: ProjVersion) => kind === 'modpack' ? v.hasPack : !inst ? false : kind === 'mod' ? v.mc.includes(inst.mc) && v.loaders.includes(inst.loader) : v.mc.includes(inst.mc)
  const opts = proj ? proj.versions.filter(ok) : []
  useEffect(() => { if (proj && !opts.some(v => v.id === sel)) setSel((opts.find(v => v.type === 'release') ?? opts[0])?.id ?? '') }, [proj, inst?.id])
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
  const selV = proj?.versions.find(v => v.id === sel)
  return (
    <div className="dr wide">
      <button className="fc" style={{ alignSelf: 'flex-end' }} onClick={onClose}>✕ Kapat</button>
      <div className="row"><Thumb src={hit.icon} name={hit.title} /><div><h3>{hit.title}</h3><span className="st">{hit.author} · ⬇ {fmt.format(hit.downloads)} · ♥ {fmt.format(hit.follows)}</span></div></div>
      <p style={{ color: 'var(--mu)', margin: 0 }}>{hit.desc}</p>
      {err && <p className="st" style={{ color: '#ff6b6b' }}>{err}</p>}
      {!proj && !err && <span className="st">Ayrıntılar yükleniyor…</span>}
      {proj && <>
        <div className="inst"><h5>Kurulum</h5>
          {kind === 'modpack' ? <p className="st">Paket yeni bir profil olarak kurulur; her sürüm kendi Minecraft sürümü ve yükleyicisiyle gelir.</p>
            : <p className="st">Hedef profil: {inst ? <b>{inst.name} (MC {inst.mc}{kind === 'mod' ? ` · ${LN[inst.loader]}` : ''})</b> : 'profil yok; önce bir profil oluştur'}</p>}
          {opts.length ? <select className="fi" value={sel} onChange={e => setSel(e.target.value)}>{opts.map(v => <option key={v.id} value={v.id}>{v.number} · {TYPE_TR[v.type]} · {mcText(v.mc)}{kind === 'modpack' ? ` · ${v.loaders.map(l => LN[l] ?? l).join('/')}` : ''} · {v.date}</option>)}</select>
            : <p className="st">{kind === 'modpack' ? 'Kurulabilir paket sürümü yok.' : inst ? `Bu profille (MC ${inst.mc}${kind === 'mod' ? ` · ${LN[inst.loader]}` : ''}) uyumlu sürüm yok.` : ''}</p>}
          {kind === 'datapack' && inst && (worlds.length ? <select className="fi" value={world} onChange={e => setWorld(e.target.value)}>{worlds.map(w => <option key={w}>{w}</option>)}</select> : <p className="st">Bu profilde henüz dünya yok; önce oyunda bir dünya oluştur.</p>)}
          {kind === 'mod' && selV && selV.deps.length > 0 && <p className="st">Bağımlılıklar: {selV.deps.map(d => `${proj.depNames[d.projectId] ?? d.projectId} (${DEP_TR[d.type] ?? d.type})`).join(', ')}. Gerekli olanlar otomatik kurulur.</p>}
          <button className="btn" disabled={busy || installed || !sel || (kind !== 'modpack' && !inst) || (kind === 'datapack' && !world)} onClick={() => void doInstall(sel)}>{installed ? 'KURULU ✓' : busy ? 'KURULUYOR…' : kind === 'modpack' ? 'PROFİL OLARAK KUR' : 'KUR'}</button>
        </div>
        {proj.body && <div><h5>Açıklama</h5><Markdown text={more ? proj.body : proj.body.slice(0, 1500)} />{proj.body.length > 1500 && <a className="lnk" onClick={() => setMore(m => !m)}>{more ? 'Daha az göster' : 'Tamamını göster'}</a>}</div>}
        {proj.gallery.length > 0 && <div className="gal">{proj.gallery.map(x => <img key={x.url} alt={x.title} src={x.url} loading="lazy" />)}</div>}
        <div><div className="kv"><span>Lisans</span><b>{proj.license || 'belirtilmemiş'}</b></div>
          {kind === 'mod' && <div className="kv"><span>İstemci / Sunucu</span><b>{SIDE[proj.client] ?? '—'} / {SIDE[proj.server] ?? '—'}</b></div>}
          {proj.loaders.length > 0 && <div className="kv"><span>Yükleyiciler</span><b>{proj.loaders.map(l => LN[l] ?? l).join(', ')}</b></div>}
          <div className="kv"><span>Minecraft sürümleri</span><b title={proj.gameVersions.join(', ')}>{proj.gameVersions.length ? `${proj.gameVersions[proj.gameVersions.length - 1]} … ${proj.gameVersions[0]} (${proj.gameVersions.length})` : '—'}</b></div></div>
        <div className="chips">{proj.categories.filter(c => CAT_TR[c]).map(c => <span key={c}>{CAT_TR[c]}</span>)}</div>
        {proj.links.length > 0 && <div className="row" style={{ flexWrap: 'wrap' }}>{proj.links.map(l => <button key={l.url} className="btn g" onClick={() => void t.mods.open(l.url)}>{l.label}</button>)}</div>}
        <h5>Sürümler ({proj.versions.length})</h5>
        {proj.versions.map(v => (
          <details key={v.id} className="ver"><summary><b>{v.number}</b><span className={'vt ' + v.type}>{TYPE_TR[v.type]}</span><span className="st">{mcText(v.mc)} · {v.loaders.map(l => LN[l] ?? l).join('/')} · {v.date}</span>{ok(v) && <i className="okb">uyumlu</i>}</summary>
            <div className="vb">{v.changelog ? <Markdown text={v.changelog} /> : <p className="st">Değişiklik notu yok.</p>}
              {v.deps.length > 0 && <div className="deps"><b>Bağımlılıklar</b>{v.deps.map(d => <span key={d.projectId + d.type} className={'dep ' + d.type}>{proj.depNames[d.projectId] ?? d.projectId} · {DEP_TR[d.type] ?? d.type}</span>)}</div>}
              {ok(v) && <button className="btn g sm" disabled={busy || installed || (kind === 'datapack' && !world)} onClick={() => void doInstall(v.id)}>Bu sürümü kur</button>}</div></details>))}
      </>}
    </div>
  )
}

// Kurulu içerik: modlar (etkinleştir/devre dışı/güncelle/kaldır), shader-kaynak-veri paketleri ve paket güncelleme
function Installed({ inst, toast, put }: { inst: Inst; toast: (m: string) => void; put: (i: Inst) => void }) {
  const t = window.tank!, [busy, setBusy] = useState<string | null>(null)
  const [upd, setUpd] = useState<ModUpdate[]>([]), [cu, setCu] = useState<{ kind: string; projectId: string; world?: string; from: string; to: string }[]>([]), [pk, setPk] = useState<PackCheck | null>(null)
  useEffect(() => { setUpd([]); setCu([]); setPk(null) }, [inst.id])
  const check = async () => {
    setBusy('check'); const [a, b] = await Promise.all([t.mods.check(inst.id), t.cont.check(inst.id)]); setBusy(null)
    if (!a.ok) return toast(a.error); if (!b.ok) return toast(b.error)
    setUpd(a.updates); setCu(b.updates); const n = a.updates.length + b.updates.length, f = a.failed + b.failed
    toast(n ? `${n} güncelleme var.` : f ? `${f} öğe kontrol edilemedi; kalanlar güncel.` : 'Her şey güncel.')
  }
  const updMod = async (m: ModRec) => { setBusy(m.projectId); const r = await t.mods.update(inst.id, m.projectId); setBusy(null); if (r.ok) { put(r.instance); setUpd(u => u.filter(x => x.projectId !== m.projectId)) } else toast(r.error) }
  const togMod = async (m: ModRec) => { const r = await t.mods.toggle(inst.id, m.projectId); if (r.ok) put(r.instance); else toast(r.error) }
  const rmMod = async (m: ModRec) => { if (!confirm(`“${m.title}” kaldırılsın mı?`)) return; const r = await t.mods.uninstall(inst.id, m.projectId); if (r.ok) put(r.instance); else toast(r.error) }
  const same = (a: { kind: string; projectId: string; world?: string }, c: ContentRec) => a.kind === c.kind && a.projectId === c.projectId && a.world === c.world
  const updCont = async (c: ContentRec) => { setBusy(c.projectId + c.kind); const r = await t.cont.update(inst.id, c.kind, c.projectId, c.world); setBusy(null); if (r.ok) { put(r.instance); setCu(u => u.filter(x => !same(x, c))) } else toast(r.error) }
  const rmCont = async (c: ContentRec) => { if (!confirm(`“${c.title}” kaldırılsın mı?`)) return; const r = await t.cont.remove(inst.id, c.kind, c.projectId, c.world); if (r.ok) put(r.instance); else toast(r.error) }
  const packChk = async () => { setBusy('pack'); const r = await t.pack.check(inst.id); setBusy(null); if (r.ok) { setPk(r); if (!r.latest) toast('Paket güncel.') } else toast(r.error) }
  const packUpd = async () => {
    if (!pk?.latest || !confirm(`Paket ${pk.latest.number} sürümüne güncellensin mi?\nEski paket dosyaları değişir; senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur.`)) return
    setBusy('pack'); const r = await t.pack.update(inst.id, pk.latest.id); setBusy(null); if (r.ok) { put(r.instance); setPk(null); toast('Paket güncellendi.') } else toast(r.error)
  }
  const ident = async () => { setBusy('ident'); const r = await t.pack.identify(inst.id); setBusy(null); if (r.ok) { put(r.instance); toast('Paket modları tanındı.') } else toast(r.error) }
  const unknown = inst.mods.filter(m => m.projectId.startsWith('file-')).length
  return (<>
    <div className="tools"><button className="btn g" disabled={busy === 'check' || (!inst.mods.length && !inst.content?.length)} onClick={() => void check()}>{busy === 'check' ? 'KONTROL EDİLİYOR…' : 'GÜNCELLEMELERİ KONTROL ET'}</button>
      {inst.pack && <button className="btn g" disabled={busy === 'pack'} onClick={() => void packChk()}>PAKET GÜNCELLEMESİNİ DENETLE</button>}
      {unknown > 0 && <button className="btn g" disabled={busy === 'ident'} onClick={() => void ident()}>MODLARI TANI ({unknown})</button>}</div>
    {pk?.latest && <div className="lodp"><div className="mt"><b>Paket güncellemesi var: {pk.current.number || 'mevcut'} → {pk.latest.number}</b><span style={{ whiteSpace: 'normal' }}>Senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur.</span></div><button className="btn" disabled={busy === 'pack'} onClick={() => void packUpd()}>GÜNCELLE</button></div>}
    {!inst.mods.length && !inst.content?.length && <div className="empty">Bu profilde henüz içerik yok. Diğer sekmelerden kurabilirsin.</div>}
    {inst.mods.map(m => { const u = upd.find(x => x.projectId === m.projectId); return (
      <div className="mrow" key={m.projectId} style={{ opacity: m.enabled ? 1 : .55, cursor: 'default' }}>
        <Thumb src={m.icon} name={m.title} />
        <div className="mt"><b>{m.title}{m.dep && <span className="st"> · bağımlılık</span>}{m.pack && <span className="st"> · paket</span>}</b><span>{m.version ? `Sürüm ${m.version} · ` : ''}{m.file}</span>{u && <span className="upb">Güncelleme var: {u.from} → {u.to}</span>}</div>
        {u && <button className="btn" disabled={busy === m.projectId} onClick={() => void updMod(m)}>{busy === m.projectId ? '…' : 'GÜNCELLE'}</button>}
        <div className={'tg' + (m.enabled ? ' on' : '')} title={m.enabled ? 'Devre dışı bırak' : 'Etkinleştir'} onClick={() => void togMod(m)} />
        <button className="btn g" style={{ minWidth: 0 }} onClick={() => void rmMod(m)}>Kaldır</button>
      </div>) })}
    {(inst.content ?? []).map(c => { const u = cu.find(x => same(x, c)); return (
      <div className="mrow" key={c.kind + c.projectId + (c.world ?? '')} style={{ cursor: 'default' }}>
        <Thumb src={c.icon} name={c.title} />
        <div className="mt"><b>{c.title} <span className="st">· {CK_TR[c.kind]}{c.world ? ` · ${c.world}` : ''}</span></b><span>{c.version ? `Sürüm ${c.version} · ` : ''}{c.file}</span>{u && <span className="upb">Güncelleme var: {u.from} → {u.to}</span>}</div>
        {u && <button className="btn" disabled={busy === c.projectId + c.kind} onClick={() => void updCont(c)}>GÜNCELLE</button>}
        <button className="btn g" style={{ minWidth: 0 }} onClick={() => void rmCont(c)}>Kaldır</button>
      </div>) })}
  </>)
}

export default function ModLibrary({ toast, g, p, query }: { toast: (m: string) => void; g: Game; p: Profiles; query?: { q: string; n: number } }) {
  const api = window.tank?.mods
  const { insts, setInsts, selId, setSelId } = p
  const inst = insts?.find(i => i.id === selId) ?? insts?.[0]
  const [tab, setTab] = useState<Tab>('mod'), [q, setQ] = useState(''), [cat, setCat] = useState(''), [sort, setSort] = useState('relevance'), [compat, setCompat] = useState(true)
  const [hits, setHits] = useState<ModHit[]>([]), [total, setTotal] = useState(0), [loading, setLoading] = useState(false), [cats, setCats] = useState<string[]>([])
  const [detail, setDetail] = useState<ModHit | null>(null), [form, setForm] = useState(false), [provs, setProvs] = useState<ProviderInfo[]>([])
  const seq = useRef(0)
  useEffect(() => { window.tank?.prov.list().then(r => { if (r.ok) setProvs(r.providers) }) }, [])
  useEffect(() => { if (query?.q) { setTab('mod'); setQ(query.q); setCat('') } }, [query?.n])
  useEffect(() => { if (tab === 'installed' || !api) return; setCats([]); api.categories(tab).then(r => { if (r.ok) setCats(r.categories.filter(c => CAT_TR[c])) }) }, [tab])
  const run = (offset: number) => {
    if (!api || tab === 'installed') return
    const my = ++seq.current, c = compat && tab !== 'modpack' ? inst : undefined
    setLoading(true)
    api.search({ query: q, type: tab, mc: c?.mc, loader: c && tab === 'mod' && c.loader !== 'vanilla' ? c.loader : undefined, category: cat || undefined, sort, offset, provider: 'modrinth' }).then(r => {
      if (my !== seq.current) return
      setLoading(false)
      if (!r.ok) return toast(r.error)
      setTotal(r.total); setHits(h => (offset ? [...h, ...r.hits] : r.hits))
    })
  }
  useEffect(() => { const t = setTimeout(() => run(0), q ? 350 : 0); return () => clearTimeout(t) }, [tab, q, cat, sort, compat, inst?.id, inst?.mc, inst?.loader])
  if (!api) return <section className="view on"><PageHead title="Mod Kütüphanesi" sub="Mod kütüphanesi yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  const put = (i: Inst) => setInsts(l => (l ? (l.some(x => x.id === i.id) ? l.map(x => (x.id === i.id ? i : x)) : [...l, i]) : [i]))
  const spot = tab !== 'installed' && !q && !cat && hits.length > 0 ? hits[0] : null
  const kind: Kind | null = tab === 'installed' ? null : tab
  const have = (h: ModHit) => !!inst && (tab === 'mod' ? inst.mods.some(m => m.projectId === h.id) : tab === 'modpack' ? false : !!inst.content?.some(r => r.kind === tab && r.projectId === h.id))
  const btn = (h: ModHit) => <button className={have(h) ? 'btn ok' : 'btn'} onClick={e => { e.stopPropagation(); setDetail(h) }}>{have(h) ? 'KURULU ✓' : 'İNCELE / KUR'}</button>
  return (
    <section className="view on">
      <PageHead title="Mod Kütüphanesi" sub="Modrinth’ten mod, mod paketi, shader, kaynak paketi ve veri paketi keşfet; profillerine kur" />
      <div className="pbar">
        {inst ? <>
          <select className="pbsel" value={inst.id} onChange={e => setSelId(e.target.value)}>{(insts ?? []).map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
          <span className="chips"><span>MC {inst.mc}</span><span>{LN[inst.loader] ?? inst.loader}{inst.loaderVersion ? ` ${inst.loaderVersion}` : ''}</span><span>{inst.mods.length} mod</span></span>
        </> : <span className="st">{insts ? 'Kurmak için bir profil oluştur.' : 'Yükleniyor…'}</span>}
        <select className="pbsel" style={{ marginLeft: 'auto' }} value="modrinth" title="İçerik kaynağı" onChange={() => {}}>
          {(provs.length ? provs : [{ id: 'modrinth', name: 'Modrinth', available: true }]).map(x => <option key={x.id} value={x.id} disabled={!x.available} title={(x as ProviderInfo).reason}>Kaynak: {x.name}{x.available ? '' : ' (API anahtarı gerekir)'}</option>)}
        </select>
        <button className="btn" onClick={() => setForm(true)}>+ YENİ PROFİL</button>
      </div>
      <div className="tabs">{TABS.map(([k, v]) => <button key={k} className={'fc' + (tab === k ? ' on' : '')} onClick={() => { setTab(k); setCat('') }}>{v}{k === 'installed' && inst ? ` (${inst.mods.length + (inst.content?.length ?? 0)})` : ''}</button>)}</div>
      {tab === 'installed' ? (inst ? <Installed inst={inst} toast={toast} put={put} /> : <div className="empty">Henüz profil yok.</div>) : (
        <div className="lib">
          <div className="rail">
            <h4>Kategori</h4><button className={cat === '' ? 'on' : ''} onClick={() => setCat('')}>Tümü</button>
            {cats.map(c => <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{CAT_TR[c]}</button>)}
            {tab !== 'modpack' && inst && <><h4>Uyumluluk</h4><div className="row" style={{ padding: '0 12px', gap: 10 }}><div className={'tg' + (compat ? ' on' : '')} onClick={() => setCompat(!compat)} /><span className="st" style={{ margin: 0 }}>MC {inst.mc}{tab === 'mod' && inst.loader !== 'vanilla' ? ` · ${LN[inst.loader]}` : ''}</span></div></>}
          </div>
          <div>
            <div className="tools">
              <label className="srch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg><input value={q} onChange={e => setQ(e.target.value)} placeholder={`${TABS.find(x => x[0] === tab)?.[1]} ara…`} /></label>
              <select value={sort} onChange={e => setSort(e.target.value)}>{SORTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            {tab === 'mod' && inst?.loader === 'vanilla' && <p className="notice">Vanilla profilde mod kurulamaz; Fabric, Forge, NeoForge veya Quilt profili seç.</p>}
            {spot && <div className="spot" onClick={() => setDetail(spot)}>
              {spot.cover && <img className="bg" alt="" src={spot.cover} />}
              <div className="in"><span className="tag">ÖNE ÇIKAN</span><h2 style={{ fontSize: 26 }}>{spot.title}</h2><p className="st" style={{ margin: 0 }}>{spot.desc}</p>
                <div className="chips"><span>⬇ {fmt.format(spot.downloads)}</span><span>♥ {fmt.format(spot.follows)}</span></div>
                <div className="row"><Thumb src={spot.icon} name={spot.title} />{btn(spot)}</div></div></div>}
            {hits.filter(h => h.id !== spot?.id).map(h => (
              <div className="mrow" key={h.id} onClick={() => setDetail(h)}>
                <Thumb src={h.icon} name={h.title} />
                <div className="mt"><b>{h.title} <span className="st">· {h.author}</span></b><span>{h.desc}</span>
                  <span className="chips" style={{ marginTop: 4 }}>{h.loaders.slice(0, 3).map(l => <span key={l}>{LN[l]}</span>)}{h.cats.filter(c => CAT_TR[c]).map(c => <span key={c}>{CAT_TR[c]}</span>)}</span></div>
                <span className="st" title="İndirme">⬇ {fmt.format(h.downloads)}</span>
                {btn(h)}
              </div>))}
            {!loading && !hits.length && <div className="empty">Sonuç bulunamadı. {compat && tab !== 'modpack' && inst ? 'Uyumluluk filtresini kapatmayı dene.' : 'Aramayı değiştir.'}</div>}
            {loading && <div className="empty">Yükleniyor…</div>}
            {!loading && hits.length > 0 && hits.length < total && <button className="btn g" style={{ width: '100%' }} onClick={() => run(hits.length)}>DAHA FAZLA YÜKLE ({hits.length}/{total})</button>}
            <p className="st" style={{ marginTop: 12 }}>Açıklamalar otomatik çevrilir (Ayarlar → Görünüm’den kapatılabilir); çeviri hatalı olabilir.</p>
          </div>
        </div>
      )}
      {detail && kind && <Detail hit={detail} kind={kind} inst={inst} toast={toast} onClose={() => setDetail(null)} onInst={put} onPack={i => { put(i); setSelId(i.id); setTab('installed') }} />}
      {form && <ProfileForm g={g} toast={toast} onClose={() => setForm(false)} onSaved={i => { put(i); setSelId(i.id); setForm(false); toast(`“${i.name}” oluşturuldu.`) }} />}
    </section>
  )
}
