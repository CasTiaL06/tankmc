import { useEffect, useMemo, useState } from 'react'
import type { Game } from '../lib/useGame'
import VersionPicker from './VersionPicker'
import RamControl from './RamControl'
import { Check, Empty, Ic, Modal, Select, Skeleton } from './ui'
import type { Opt } from './ui'
import { scene, Biome } from '../lib/scene'
import { LN } from '../lib/labels'

const LOADERS = ['vanilla', 'fabric', 'quilt', 'forge', 'neoforge']
const BIOMES: Biome[] = ['grass', 'nether', 'end', 'snow', 'desert', 'cave']
const BN: Record<string, string> = { grass: 'Çayır', nether: 'Nether', end: 'End', snow: 'Kar', desert: 'Çöl', cave: 'Mağara' }
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)

// Profil oluşturma/düzenleme. Minecraft sürümü, yükleyici ve yükleyici sürümü bağımsız seçilir; boş bırakılan RAM/Java alanları genel ayarı kullanır.
export default function ProfileForm({ g, inst, preset, onClose, onSaved, toast }: { g: Game; inst?: Inst; preset?: { name?: string; loader?: string; mc?: string }; onClose: () => void; onSaved: (i: Inst) => void; toast: (m: string) => void }) {
  const [name, setName] = useState(inst?.name ?? preset?.name ?? ''), [loader, setLoader] = useState(inst?.loader ?? (preset?.loader && LOADERS.includes(preset.loader) ? preset.loader : 'fabric')), [biome, setBiome] = useState<string>(inst?.biome ?? '')
  const [mc, setMc] = useState(inst?.mc ?? preset?.mc ?? g.vers[0] ?? ''), [lv, setLv] = useState(inst?.loaderVersion ?? '')
  const [games, setGames] = useState<Set<string> | null>(null), [lvs, setLvs] = useState<LoaderVer[] | null>(null), [busy, setBusy] = useState(false)
  const [ram, setRam] = useState<number | null>(inst?.ramMb ?? null), [java, setJava] = useState(inst?.javaPath ?? '')
  const [sys, setSys] = useState({ totalMb: 16384, maxMb: 16384 }), [gset, setGset] = useState<{ ramMb: number; javaAuto: boolean; javaPath: string } | null>(null)
  const [javas, setJavas] = useState<JavaInfo[] | null>(null), [need, setNeed] = useState<number | null>(null), [jerr, setJerr] = useState('')
  const edit = !!inst, api = window.tank
  useEffect(() => {
    api?.sys.info().then(r => { if (r.ok) setSys({ totalMb: r.totalMb, maxMb: r.maxRamMb }) })
    api?.settings.get().then(r => { setGset({ ramMb: r.settings.ramMb, javaAuto: r.settings.javaAuto, javaPath: r.settings.javaPath }) })
    api?.java.detect().then(r => setJavas(r.ok ? r.list : []))
  }, [])
  useEffect(() => { setNeed(null); if (mc) api?.java.required(mc).then(r => { if (r.ok) setNeed(r.req?.major ?? null) }) }, [mc])
  useEffect(() => {
    if (edit || loader === 'vanilla' || !api) { setGames(null); return }
    setGames(new Set()); let alive = true
    api.loaders.games(loader).then(r => { if (alive) { if (r.ok) { setGames(new Set(r.games)); setMc(m => (r.games.includes(m) ? m : g.all.find(v => v.kind === 'release' && r.games.includes(v.id))?.id ?? r.games[0] ?? '')) } else toast(r.error) } })
    return () => { alive = false }
  }, [loader])
  useEffect(() => {
    setLvs(null); if (loader === 'vanilla' || !mc || !api) return; let alive = true
    api.loaders.versions(loader, mc).then(r => { if (alive) { setLvs(r.ok ? r.versions : []); if (!edit) setLv('') } })
    return () => { alive = false }
  }, [loader, mc])
  const lvOpts: Opt[] = [{ value: '', label: 'Otomatik (önerilen)', hint: lvs?.find(v => v.tag === 'önerilen' || v.tag === 'kararlı')?.id }, ...(lvs ?? []).map(v => ({ value: v.id, label: v.id, hint: v.tag }))]
  const jOpts: Opt[] = [{ value: '', label: gset && !gset.javaAuto && gset.javaPath ? 'Genel ayar (elle seçilmiş)' : 'Genel ayar (otomatik Java)' }, ...(javas ?? []).map(j => ({ value: j.path, label: `Java ${j.major} · ${j.vendor}`, hint: j.version })), ...(java && !(javas ?? []).some(j => j.path === java) ? [{ value: java, label: java.split(/[\\/]/).slice(-3, -2)[0] ?? 'Özel Java', hint: 'elle' }] : [])]
  const jInfo = java ? (javas ?? []).find(j => j.path === java) : undefined
  const jWarn = java && need && jInfo ? (jInfo.major < need ? `Java ${jInfo.major}, Minecraft ${mc} için yetersiz (Java ${need} gerekir); oyun açılmayabilir.` : jInfo.major > need ? `Java ${jInfo.major}, gereken sürümden (${need}) yeni; genelde çalışır ama garanti değildir.` : '') : ''
  const pickJava = async () => { const p = await api?.settings.pick('java'); if (!p) return; const r = await api!.java.validate(p); if (r.ok) { setJerr(''); setJava(p); setJavas(l => (l && !l.some(x => x.path === p) ? [...l, r.info] : l)) } else setJerr(r.error) }
  const save = async () => {
    if (!api) return; setBusy(true)
    try {
      if (edit) {
        const r = await api.prof.update(inst!.id, { name, ramMb: ram, javaPath: java, loaderVersion: lv, biome }); if (!r.ok) return toast(r.error); onSaved(r.instance)
      } else {
        const r = await api.mods.create(name, mc, loader, lv || undefined); if (!r.ok) return toast(r.error)
        let i = r.instance
        if (ram || java || biome) { const u = await api.prof.update(i.id, { ramMb: ram, javaPath: java, biome }); if (u.ok) i = u.instance; else toast(u.error) }
        onSaved(i)
      }
    } finally { setBusy(false) }
  }
  const prev = useMemo(() => scene(hash(name || 'profil') % 997, (biome as Biome) || BIOMES[hash((name || 'profil') + loader) % 6]), [name, biome, loader])
  const sum = `Minecraft ${mc || '—'} · ${LN[loader]}${loader !== 'vanilla' ? ` ${lv || '(otomatik)'}` : ''} · RAM ${ram ? +(ram / 1024).toFixed(1) + ' GB (profile özel)' : gset ? +(gset.ramMb / 1024).toFixed(1) + ' GB (genel)' : 'genel'} · Java ${java ? (jInfo ? jInfo.major : 'özel') : 'genel ayar'}`
  return (
    <Modal onClose={onClose} width={640} label={edit ? 'Profili düzenle' : 'Yeni profil'}>
      <h3 style={{ margin: 0 }}>{edit ? 'Profili düzenle' : 'Yeni profil'}</h3>
      <div className="pf-top">
        <div className="pf-ico" dangerouslySetInnerHTML={{ __html: prev }} aria-hidden="true" />
        <div className="pf-name"><input className="fi" placeholder="Profil adı (örn. PvP, Survival, Performans)" maxLength={40} value={name} onChange={e => setName(e.target.value)} aria-label="Profil adı" />
          <div className="biomes" role="radiogroup" aria-label="Profil simgesi"><button type="button" role="radio" aria-checked={!biome} className={'bm' + (!biome ? ' on' : '')} onClick={() => setBiome('')}>Otomatik</button>
            {BIOMES.map(b => <button type="button" key={b} role="radio" aria-checked={biome === b} className={'bm' + (biome === b ? ' on' : '')} onClick={() => setBiome(b)}>{BN[b]}</button>)}</div></div>
      </div>
      <div className="pf-sec"><h5>Sürüm</h5>
        {edit ? <p className="st" style={{ margin: 0 }}>Minecraft {inst!.mc} · {LN[inst!.loader]}. Sürüm ve yükleyici türü sonradan değiştirilemez (modlar uyumsuz kalırdı); farklı bir sürüm için yeni profil oluştur.</p> : <>
          <div className="seg" role="radiogroup" aria-label="Mod yükleyici">{LOADERS.map(l => <button type="button" key={l} role="radio" aria-checked={loader === l} className={loader === l ? 'on' : ''} onClick={() => setLoader(l)}>{LN[l]}</button>)}</div>
          <VersionPicker all={g.all.filter(v => /^[\w.\-]{1,40}$/.test(v.id))} value={mc} onChange={setMc} allowed={games} loaderName={loader === 'vanilla' ? undefined : LN[loader]} />
          {loader !== 'vanilla' && games && !games.size && <p className="st" style={{ margin: 0 }}>{LN[loader]} için desteklenen sürümler yükleniyor…</p>}</>}
        {loader !== 'vanilla' && <div className="pf-row"><span>{LN[loader]} sürümü</span>{lvs === null ? <Skeleton h={40} r={12} /> : <Select className="fw" value={lv} options={lvOpts} onChange={setLv} searchable={lvOpts.length > 12} />}</div>}
      </div>
      <div className="pf-sec"><h5>Kaynaklar</h5>
        <Check checked={ram !== null} onChange={v => setRam(v ? (gset?.ramMb ?? 4096) : null)} label="Bu profile özel RAM kullan" />
        {ram !== null ? <RamControl valueMb={ram} onChange={setRam} totalMb={sys.totalMb} maxMb={sys.maxMb} modded={loader !== 'vanilla'} /> : <p className="st" style={{ margin: 0 }}>Genel ayar kullanılıyor{gset ? `: ${+(gset.ramMb / 1024).toFixed(1)} GB` : ''} (Ayarlar → Oyun).</p>}
        <div className="pf-row"><span>Java{need ? ` (gereken: ${need})` : ''}</span>
          {javas === null ? <Skeleton h={40} r={12} /> : <div className="row"><Select className="fw" value={java} options={jOpts} onChange={setJava} /><button type="button" className="btn g" style={{ minWidth: 0 }} onClick={() => void pickJava()}>Gözat…</button></div>}
          {!java && <p className="st" style={{ margin: '6px 0 0' }}>Genel ayar kullanılıyor{gset?.javaAuto ? ': Minecraft için uygun Java otomatik indirilir.' : '.'}</p>}
          {(jerr || jWarn) && <p className="rwarn">{jerr || jWarn}</p>}</div>
      </div>
      <div className="pf-sum"><Ic n="info" size={15} /><span>{sum}</span></div>
      <div className="acts"><button className="btn g" onClick={onClose}>İptal</button><button className="btn" disabled={busy || !name.trim() || !mc} onClick={() => void save()}>{busy ? 'KAYDEDİLİYOR…' : edit ? 'KAYDET' : 'PROFİLİ OLUŞTUR'}</button></div>
    </Modal>
  )
}
