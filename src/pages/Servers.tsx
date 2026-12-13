import { memo, useEffect, useRef, useState } from 'react'
import type { Game } from '../lib/useGame'
import type { Target } from '../lib/useTarget'
import PageHead from '../components/PageHead'
import { Empty, Ic, IconBtn, Modal, MoreMenu, Skeleton, Tip, confirmDialog } from '../components/ui'
import { compatWith, parseServerVersion } from '../lib/srvver'
import type { SrvCompat } from '../lib/srvver'

type St = PingRes | { checking: true }
const clean = (s?: string) => (s ?? '').replace(/§./g, '').trim() // sunucunun renk kodları
const nf = new Intl.NumberFormat('tr-TR')
// Varsayılan sunucu ikonu: ikon yokken/geçersizken bile kart boyutu ve görünümü sabit kalır
const DefaultIcon = () => <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" fill="#15161a" /><g fill="none" stroke="#ff6a1a" strokeWidth="2.4" strokeLinejoin="round"><rect x="12" y="14" width="40" height="13" rx="3" /><rect x="12" y="31" width="40" height="13" rx="3" /><path d="M20 20.5h.01M20 37.5h.01M28 20.5h12M28 37.5h12" strokeLinecap="round" /><path d="M32 44v6M22 52h20" strokeLinecap="round" /></g></svg>
function Icon({ src, size = 64 }: { src?: string; size?: number }) {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [src])
  return <div className="si" style={{ width: size, height: size }}>{src && !bad ? <img alt="" src={src} width={size} height={size} onError={() => setBad(true)} /> : <DefaultIcon />}</div>
}
const iconOf = (st: St | undefined, cached?: string) => (st && 'favicon' in st && st.favicon ? st.favicon : cached) // yeni ikon varsa o; yoksa/çevrimdışıysa son geçerli (önbellekteki) ikon
const COMPAT_TXT: Record<SrvCompat, string> = { yes: 'Seçili hedef sunucunun bildirdiği sürümle uyumlu görünüyor', no: 'Seçili hedef sunucunun bildirdiği sürümlerin dışında', unknown: 'Sürüm uyumluluğu doğrulanamadı' }
// Yalnızca gerçekten ölçülen bilgiler gösterilir; alınamayan alan hiç gösterilmez (sahte değer yok)
function Stats({ st, mc }: { st?: St; mc: string }) {
  if (!st || 'checking' in st) return <div className="sst"><span className="sp chk"><i className="tspin" style={{ width: 10, height: 10 }} /> Kontrol ediliyor</span></div>
  if (!st.online) return <div className="sst"><span className="sp off"><i className="dot" /> Çevrimdışı</span>{st.error && <Tip text={st.error}><span className="sp mu">{st.error.slice(0, 40)}</span></Tip>}</div>
  const ver = clean(st.version), pc = st.latency === undefined ? '' : st.latency < 80 ? 'g' : st.latency < 200 ? 'y' : 'r', cp = ver ? compatWith(mc, parseServerVersion(ver)) : 'unknown'
  return <div className="sst"><span className="sp on"><i className="dot" /> Çevrimiçi</span>
    {st.players !== undefined && <span className="sp" title="Oyuncu sayısı"><Ic n="users" size={13} /> {nf.format(st.players)}{st.max !== undefined ? <small> / {nf.format(st.max)}</small> : null}</span>}
    {st.latency !== undefined && <span className={'sp ping ' + pc} title="Gecikme (ping)"><Ic n="ping" size={13} /> {st.latency} ms</span>}
    {ver && <Tip text={`${ver} — ${COMPAT_TXT[cp]}`}><span className={'sp ver c-' + cp}>{cp === 'yes' ? <Ic n="check" size={12} /> : cp === 'no' ? <Ic n="warn" size={12} /> : null}<span className="vt1">{ver}</span></span></Tip>}</div>
}
const Card = memo(function Card({ s, st, icon, mc, canJoin, onJoin, onDetail, onFav, items }: { s: SrvEntry; st?: St; icon?: string; mc: string; canJoin: boolean; onJoin: () => void; onDetail: () => void; onFav: () => void; items: Parameters<typeof MoreMenu>[0]['items'] }) {
  const online = !!st && 'online' in st && st.online, motd = clean(st && 'motd' in st ? st.motd : '') || s.desc
  return (
    <div className="scard">
      <div className="shead"><Icon src={iconOf(st, icon)} /><div className="sid"><h3 title={s.name}>{s.name}</h3><span className="addr" title={s.address}>{s.address}</span></div>
        <button className={'sfav' + (s.fav ? ' on' : '')} aria-pressed={s.fav} aria-label={s.fav ? 'Favoriden çıkar' : 'Favorilere ekle'} onClick={onFav}><Ic n="star" size={17} /></button></div>
      {motd && <p className="smotd" title={motd}>{motd}</p>}
      <Stats st={st} mc={mc} />
      <div className="sact"><button className="btn sjoin" disabled={!canJoin || !online} onClick={onJoin}>KATIL</button><IconBtn icon="info" tip="Ayrıntılar" onClick={onDetail} /><MoreMenu items={items} /></div>
    </div>
  )
})

function Edit({ srv, onSave, onClose }: { srv?: SrvEntry; onSave: (e: SrvEntry) => void; onClose: () => void }) {
  const [name, setName] = useState(srv?.name ?? ''), [address, setAddress] = useState(srv?.address ?? ''), [desc, setDesc] = useState(srv?.desc ?? '')
  return (
    <Modal onClose={onClose} width={480} label={srv ? 'Sunucuyu düzenle' : 'Sunucu ekle'} closable>
      <h3>{srv ? 'Sunucuyu düzenle' : 'Sunucu ekle'}</h3>
      <input className="fi" placeholder="Sunucu adı" maxLength={40} value={name} onChange={e => setName(e.target.value)} aria-label="Sunucu adı" />
      <input className="fi" placeholder="Adres (play.sunucu.com veya 1.2.3.4:25566)" value={address} onChange={e => setAddress(e.target.value)} aria-label="Adres" />
      <input className="fi" placeholder="Açıklama (isteğe bağlı)" maxLength={120} value={desc} onChange={e => setDesc(e.target.value)} aria-label="Açıklama" />
      <div className="acts"><button className="btn g" onClick={onClose}>İptal</button>
        <button className="btn" disabled={!name.trim() || !address.trim()} onClick={() => onSave({ id: srv?.id ?? crypto.randomUUID(), name, address, desc, fav: srv?.fav ?? false })}>KAYDET</button></div>
    </Modal>
  )
}

export default function Servers({ toast, g, t }: { toast: (m: string) => void; g: Game; t: Target }) {
  const api = window.tank?.servers
  const [list, setList] = useState<SrvEntry[] | null>(null), [st, setSt] = useState<Record<string, St>>({}), [icons, setIcons] = useState<Record<string, string>>({}), [q, setQ] = useState(''), [onlyFav, setOnlyFav] = useState(false)
  const [modal, setModal] = useState<{ kind: 'edit'; srv?: SrvEntry } | { kind: 'detail'; id: string } | null>(null), alive = useRef(true), last = useRef(0)
  // Liste ve kayıtlı ikonlar birlikte yüklenir: kartlar ilk çizimde ikonlarıyla gelir; sunucu sorgusu ayrı ve beklemesizdir
  useEffect(() => { alive.current = true; api?.icons().then(v => { if (alive.current) setIcons(v) }); api?.list().then(setList); return () => { alive.current = false } }, [])
  const key = list?.map(s => s.id + s.address).join('|') ?? ''
  const refresh = (l: SrvEntry[]) => { last.current = Date.now(); l.forEach(s => { setSt(o => (o[s.id] ? o : { ...o, [s.id]: { checking: true } })); api?.ping(s.address).then(r => { if (alive.current) setSt(o => ({ ...o, [s.id]: r })) }) }) }
  useEffect(() => { if (!list) return; refresh(list); const iv = setInterval(() => { if (!document.hidden) refresh(list) }, 60000); return () => clearInterval(iv) }, [key])
  if (!api) return <section className="view on"><PageHead title="Sunucular" sub="Sunucu listesi yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  const persist = async (l: SrvEntry[]) => { const r = await api.save(l); setList(r); return r }
  const save = async (e: SrvEntry) => {
    const l = list ?? [], r = await persist(l.some(x => x.id === e.id) ? l.map(x => (x.id === e.id ? e : x)) : [...l, e])
    if (!r.some(x => x.id === e.id)) toast('Geçersiz sunucu adresi. Örnek: play.sunucu.com veya 1.2.3.4:25566'); else setModal(null)
  }
  const remove = async (s: SrvEntry) => { if (await confirmDialog({ title: `“${s.name}” silinsin mi?`, text: 'Sunucunun kayıtlı ikonu da temizlenir.', ok: 'Sil', danger: true })) { await persist((list ?? []).filter(x => x.id !== s.id)); setIcons(o => { const n = { ...o }; delete n[s.id]; return n }); setModal(null) } }
  const flip = (s: SrvEntry) => persist((list ?? []).map(x => (x.id === s.id ? { ...x, fav: !x.fav } : x)))
  const join = (s: SrvEntry) => { setModal(null); toast(`${s.name} için ${t.r.kind === 'profile' ? `“${t.label}” profili (${t.summary})` : t.summary} başlatılıyor… İlerleme alt çubukta.`); t.play(s.address) }
  const manual = () => { if (!list) return; if (Date.now() - last.current < 8000) return toast('Az önce yenilendi; birkaç saniye bekle.'); refresh(list) }
  const L = (list ?? []).filter(s => (!onlyFav || s.fav) && (s.name + s.address).toLowerCase().includes(q.toLowerCase())).sort((a, b) => +b.fav - +a.fav)
  const det = modal?.kind === 'detail' ? (list ?? []).find(s => s.id === modal.id) : undefined, dst = det ? st[det.id] : undefined
  const canJoin = !g.busy && !g.live, onl = (x?: St) => !!x && 'online' in x && x.online
  const dver = dst && 'online' in dst && dst.online ? clean(dst.version) : '', pv = parseServerVersion(dver), cp: SrvCompat = dver ? compatWith(t.r.mc, pv) : 'unknown'
  return (
    <section className="view on">
      <PageHead title="Sunucular" sub="Kendi sunucularını ekle; oyuncu sayısı, ping ve sürüm bilgisi sunucudan canlı okunur" />
      <div className="tools">
        <label className="srch"><Ic n="search" size={15} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Sunucu ara…" aria-label="Sunucu ara" /></label>
        <button className={'fc' + (!onlyFav ? ' on' : '')} onClick={() => setOnlyFav(false)}>Tümü</button>
        <button className={'fc' + (onlyFav ? ' on' : '')} onClick={() => setOnlyFav(true)}><Ic n="star" size={13} /> Favoriler</button>
        <button className="fc" onClick={manual}><Ic n="refresh" size={13} /> Yenile</button>
        <button className="btn" onClick={() => setModal({ kind: 'edit' })}>+ SUNUCU EKLE</button>
      </div>
      {!list && <div className="sgrid2">{[0, 1].map(i => <div key={i} className="scard"><Skeleton h={64} r={12} /><Skeleton w="70%" h={12} /></div>)}</div>}
      {list && !L.length && <Empty icon="servers" title={list.length ? 'Aramanla eşleşen sunucu yok' : 'Henüz sunucu eklemedin'} text={list.length ? undefined : '“Sunucu ekle” ile ilk sunucunu ekle.'} />}
      <div className="sgrid2">{L.map(s => <Card key={s.id} s={s} st={st[s.id]} icon={icons[s.id]} mc={t.r.mc} canJoin={canJoin} onJoin={() => join(s)} onDetail={() => setModal({ kind: 'detail', id: s.id })} onFav={() => void flip(s)}
        items={[{ label: 'Ayrıntılar', icon: 'info', onClick: () => setModal({ kind: 'detail', id: s.id }) }, { label: 'Düzenle', icon: 'edit', onClick: () => setModal({ kind: 'edit', srv: s }) }, { label: 'Sil', icon: 'trash', danger: true, sep: true, onClick: () => void remove(s) }]} />)}</div>
      {modal?.kind === 'edit' && <Edit srv={modal.srv} onSave={save} onClose={() => setModal(null)} />}
      {det && <Modal onClose={() => setModal(null)} width={560} label={det.name} closable>
        <div className="row sdh"><Icon src={iconOf(dst, icons[det.id])} /><div style={{ minWidth: 0, flex: 1 }}><h3 style={{ margin: 0, overflowWrap: 'anywhere' }}>{det.name}</h3><div className="addr">{det.address}</div></div></div>
        {dst && 'online' in dst && dst.motd && <div className="motd seltxt">{clean(dst.motd)}</div>}
        <Stats st={dst} mc={t.r.mc} />
        {onl(dst) && <>
          <div className="kv stack"><span>Sunucunun bildirdiği sürüm</span><b className="seltxt">{dver || 'bilgi yok'}</b></div>
          <div className="kv stack"><span>Başlatılacak hedef</span><b>{t.r.kind === 'profile' ? `${t.label} · ` : ''}{t.summary}</b></div>
          {dver && <div className={'cmsg ' + (cp === 'yes' ? 'ok' : cp === 'no' ? 'bad' : 'warn')}><Ic n={cp === 'yes' ? 'check' : cp === 'no' ? 'warn' : 'info'} size={15} /><span>{cp === 'yes' ? <>Seçili hedef (Minecraft {t.r.mc}) sunucunun bildirdiği sürüm aralığında. Bu bir bağlantı garantisi değildir; sunucu eklentilerine bağlıdır.</> : cp === 'no' ? <>Seçili hedef (Minecraft {t.r.mc}) sunucunun bildirdiği sürüm aralığının dışında; bağlanamayabilirsin. Başlatma hedefini değiştirebilirsin.</> : <>Sürüm uyumluluğu doğrulanamadı: sunucunun bildirdiği bilgi belirsiz veya farklı sürümler eklentilerle destekleniyor olabilir.</>}</span></div>}</>}
        {det.desc && <div className="motd seltxt">{det.desc}</div>}
        <div className="acts"><button className="btn g" onClick={() => setModal({ kind: 'edit', srv: det })}>Düzenle</button><button className="btn g" onClick={() => void remove(det)}>Sil</button>
          <button className="btn" disabled={!canJoin || !onl(dst)} onClick={() => join(det)}>KATIL</button></div>
      </Modal>}
    </section>
  )
}
