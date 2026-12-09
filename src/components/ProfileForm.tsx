import { useEffect, useState } from 'react'
import type { Game } from '../lib/useGame'
import VersionPick from './VersionPick'
import { LN } from '../lib/labels'

const LOADERS = ['vanilla', 'fabric', 'quilt', 'forge', 'neoforge']
// Profil oluşturma/düzenleme: Minecraft sürümü, yükleyici ve yükleyici sürümü birbirinden bağımsız seçilir; yükleyicinin desteklemediği Minecraft sürümleri gösterilmez.
export default function ProfileForm({ g, inst, onClose, onSaved, toast }: { g: Game; inst?: Inst; onClose: () => void; onSaved: (i: Inst) => void; toast: (m: string) => void }) {
  const [name, setName] = useState(inst?.name ?? ''), [loader, setLoader] = useState(inst?.loader ?? 'fabric')
  const [mc, setMc] = useState(inst?.mc ?? g.vers[0] ?? ''), [lv, setLv] = useState(inst?.loaderVersion ?? '')
  const [games, setGames] = useState<Set<string> | null>(null), [lvs, setLvs] = useState<LoaderVer[]>([]), [busy, setBusy] = useState(false)
  const [ram, setRam] = useState<number | null>(inst?.ramMb ?? null), [java, setJava] = useState(inst?.javaPath ?? ''), [maxRam, setMaxRam] = useState(16384)
  const edit = !!inst, api = window.tank
  useEffect(() => { api?.settings.get().then(r => setMaxRam(r.maxRamMb)) }, [])
  useEffect(() => {
    if (edit || loader === 'vanilla' || !api) { setGames(null); return }
    setGames(new Set()); let alive = true
    api.loaders.games(loader).then(r => { if (alive) { if (r.ok) { setGames(new Set(r.games)); setMc(m => (r.games.includes(m) ? m : g.all.find(v => v.kind === 'release' && r.games.includes(v.id))?.id ?? r.games[0] ?? '')) } else toast(r.error) } })
    return () => { alive = false }
  }, [loader])
  useEffect(() => {
    setLvs([]); if (loader === 'vanilla' || !mc || !api) return; let alive = true
    api.loaders.versions(loader, mc).then(r => { if (alive && r.ok) { setLvs(r.versions); if (!edit) setLv('') } })
    return () => { alive = false }
  }, [loader, mc])
  const save = async () => {
    if (!api) return; setBusy(true)
    try {
      if (edit) {
        const r = await api.prof.update(inst!.id, { name, ramMb: ram, javaPath: java, loaderVersion: lv })
        if (!r.ok) return toast(r.error); onSaved(r.instance)
      } else {
        const r = await api.mods.create(name, mc, loader, lv || undefined); if (!r.ok) return toast(r.error)
        let i = r.instance
        if (ram || java) { const u = await api.prof.update(i.id, { ramMb: ram, javaPath: java }); if (u.ok) i = u.instance; else toast(u.error) }
        onSaved(i)
      }
    } finally { setBusy(false) }
  }
  const pickJava = async () => { const p = await api?.settings.pick('java'); if (p) setJava(p) }
  return (
    <div className="ov" onClick={onClose}><div className="mdl f" style={{ width: 520 }} onClick={e => e.stopPropagation()}>
      <h3>{edit ? 'Profili düzenle' : 'Yeni profil'}</h3>
      <input className="fi" placeholder="Profil adı (örn. PvP, Survival, Performans)" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
      {edit ? <p className="st" style={{ margin: 0 }}>Minecraft {inst!.mc} · {LN[inst!.loader]} (sürüm ve yükleyici türü sonradan değiştirilemez; modlar uyumsuz kalırdı. Yeni profil oluştur.)</p> : <>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <select className="fi" style={{ width: 'auto' }} value={loader} onChange={e => setLoader(e.target.value)}>{LOADERS.map(l => <option key={l} value={l}>{LN[l]}</option>)}</select>
          <VersionPick all={g.all.filter(v => /^[\w.\-]{1,40}$/.test(v.id))} value={mc} onChange={setMc} allowed={games} />
        </div>
        {loader !== 'vanilla' && games && !games.size && <p className="st" style={{ margin: 0 }}>Desteklenen sürümler yükleniyor…</p>}
      </>}
      {loader !== 'vanilla' && <select className="fi" value={lv} onChange={e => setLv(e.target.value)}>
        <option value="">{LN[loader]} sürümü: otomatik (önerilen/kararlı)</option>
        {lvs.map(v => <option key={v.id} value={v.id}>{v.id}{v.tag ? ` · ${v.tag}` : ''}</option>)}
      </select>}
      <label className="row st" style={{ margin: 0 }}><input type="checkbox" checked={ram !== null} onChange={e => setRam(e.target.checked ? Math.min(4096, maxRam) : null)} /> Bu profile özel RAM</label>
      {ram !== null && <div className="row"><input type="range" min={2048} max={maxRam} step={512} value={Math.min(ram, maxRam)} onChange={e => setRam(+e.target.value)} /><b style={{ width: 56 }}>{+(ram / 1024).toFixed(1)} GB</b></div>}
      <div className="row"><input className="fi" readOnly placeholder="Java: genel ayar kullanılır" title={java} value={java} /><button className="btn g" style={{ minWidth: 0 }} onClick={() => void pickJava()}>Seç…</button>{java && <button className="btn g" style={{ minWidth: 0 }} onClick={() => setJava('')}>Sıfırla</button>}</div>
      <div className="acts"><button className="btn g" onClick={onClose}>İptal</button><button className="btn" disabled={busy || !name.trim() || !mc} onClick={() => void save()}>{busy ? 'KAYDEDİLİYOR…' : edit ? 'KAYDET' : 'OLUŞTUR'}</button></div>
    </div></div>
  )
}
