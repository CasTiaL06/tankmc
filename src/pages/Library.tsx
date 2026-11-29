import { useState } from 'react'
import ProfileIcon from '../components/ProfileIcon'
import PageHead from '../components/PageHead'
import type { Game } from '../lib/useGame'
import type { Profiles } from '../lib/useProfiles'

// Kurulu Fabulously Optimized sürümleri: Ana sayfadan bir sürüm seçip oynayınca otomatik eklenir
export default function Library({ toast, g, p }: { toast: (m: string) => void; g: Game; p: Profiles }) {
  const [q, setQ] = useState('')
  if (!window.tank) return <section className="view on"><PageHead title="Kütüphane" sub="Kurulu sürümler yalnızca masaüstü uygulamasında görünür." /></section>
  const L = (p.insts ?? []).filter(i => i.name.toLowerCase().includes(q.toLowerCase()))
  const play = (i: Inst) => { toast(`${i.name} başlatılıyor… İlerleme alt çubukta.`); void g.play(undefined, { version: i.mc, profileId: i.id, name: i.name }) }
  const del = async (i: Inst) => {
    if (!confirm(`“${i.name}” silinsin mi? Bu sürümün klasörü ve içindeki tüm dosyalar (dünyalar, ayarlar dahil) kalıcı olarak silinir.`)) return
    const e = await p.remove(i.id); if (e) toast(e)
  }
  const canPlay = !g.busy && !g.live
  return (
    <section className="view on">
      <PageHead title="Kütüphane" sub="Kurulu Fabulously Optimized sürümlerin; her biri kendi dünyaları ve ayarlarıyla ayrı çalışır" />
      <div className="tools">
        <label className="srch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg><input value={q} onChange={e => setQ(e.target.value)} placeholder="Sürüm ara…" /></label>
      </div>
      {p.insts && !L.length && <div className="empty">{p.insts.length ? 'Aramanla eşleşen sürüm yok.' : 'Henüz kurulu sürüm yok. Ana sayfadan bir Minecraft sürümü seçip OYUNA BAŞLA’ya bas; Fabulously Optimized o sürüm için otomatik kurulur.'}</div>}
      <div className="grid pg">{L.map(i => (
        <div className="card pc" key={i.id}>
          <div className="pico"><ProfileIcon p={i} /><span className="ld">Fabric</span></div>
          <div className="cb"><h3>{i.name}</h3><p>Minecraft {i.mc} · {i.mods.length} mod</p>
            <div className="meta"><span><button className="btn g" onClick={() => void del(i)}>Sil</button></span>
              <button className="btn" disabled={!canPlay} onClick={() => play(i)}>OYNA</button></div></div>
        </div>))}</div>
    </section>
  )
}
