import { useState } from 'react'
import ProfileIcon from '../components/ProfileIcon'
import ProfileForm from '../components/ProfileForm'
import PageHead from '../components/PageHead'
import { LN } from '../lib/labels'
import type { Game } from '../lib/useGame'
import type { Profiles } from '../lib/useProfiles'

// Profiller: her biri bağımsız bir Minecraft örneği (kendi sürümü, yükleyicisi, modları, dünyaları, RAM/Java ayarı)
export default function Library({ toast, g, p, go }: { toast: (m: string) => void; g: Game; p: Profiles; go: (k: 'packs') => void }) {
  const [q, setQ] = useState(''), [form, setForm] = useState<{ inst?: Inst } | null>(null), [busy, setBusy] = useState<string | null>(null)
  const api = window.tank
  if (!api) return <section className="view on"><PageHead title="Kütüphane" sub="Profiller yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  const L = (p.insts ?? []).filter(i => i.name.toLowerCase().includes(q.toLowerCase()))
  const put = (i: Inst) => p.setInsts(l => (l ? (l.some(x => x.id === i.id) ? l.map(x => (x.id === i.id ? i : x)) : [...l, i]) : [i]))
  const play = (i: Inst) => { toast(`${i.name} başlatılıyor… İlerleme alt çubukta.`); void g.play(undefined, { version: i.mc, profileId: i.id, name: i.name }) }
  const del = async (i: Inst) => {
    if (!confirm(`“${i.name}” profili silinsin mi? Profil klasörü ve içindeki tüm dosyalar (modlar, ayarlar, dünyalar) kalıcı olarak silinir.`)) return
    const e = await p.remove(i.id); if (e) toast(e)
  }
  const dup = async (i: Inst) => { setBusy(i.id); const r = await api.prof.duplicate(i.id); setBusy(null); if (r.ok) { put(r.instance); toast(`“${r.instance.name}” oluşturuldu.`) } else toast(r.error) }
  const exp = async (i: Inst) => {
    const saves = confirm('Dünyalar (kayıtlı oyunlar) da dışa aktarılsın mı?\n\nTamam: dünyalarla birlikte (büyük olabilir)\nİptal: dünyalar olmadan')
    setBusy(i.id); const r = await api.prof.exportTo(i.id, saves); setBusy(null)
    if (!r.ok) toast(r.error); else if (!r.canceled) toast(`Dışa aktarıldı: ${r.files} dosya, ${((r.bytes ?? 0) / 1048576).toFixed(1)} MB`)
  }
  const imp = async () => { setBusy('import'); const r = await api.prof.importFrom(); setBusy(null); if (!r.ok) toast(r.error); else if (!r.canceled && r.instance) { put(r.instance); toast(`“${r.instance.name}” içe aktarıldı.`) } }
  const packUp = async (i: Inst) => {
    setBusy(i.id); const c = await api.pack.check(i.id)
    if (!c.ok) { setBusy(null); return toast(c.error) }
    if (!c.latest) { setBusy(null); return toast('Paket güncel.') }
    if (!confirm(`Yeni paket sürümü var: ${c.latest.number}.\nEski paket dosyaları değişir; senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur. Güncellensin mi?`)) { setBusy(null); return }
    const r = await api.pack.update(i.id, c.latest.id); setBusy(null)
    if (r.ok) { put(r.instance); toast('Paket güncellendi.') } else toast(r.error)
  }
  const canPlay = !g.busy && !g.live
  return (
    <section className="view on">
      <PageHead title="Kütüphane" sub="Profillerin: her biri kendi sürümü, modları ve dünyalarıyla ayrı çalışır" />
      <div className="tools">
        <label className="srch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="M21 21l-5-5" /></svg><input value={q} onChange={e => setQ(e.target.value)} placeholder="Profil ara…" /></label>
        <button className="btn g" disabled={busy === 'import'} onClick={() => void imp()}>İÇE AKTAR</button>
        <button className="btn" onClick={() => setForm({})}>+ YENİ PROFİL</button>
      </div>
      {p.insts && !L.length && <div className="empty">{p.insts.length ? 'Aramanla eşleşen profil yok.' : 'Henüz profilin yok. “Yeni profil” ile başla, bir profili içe aktar veya Mod Kütüphanesi’nden bir mod paketi kur.'}</div>}
      <div className="grid pg">{L.map(i => (
        <div className={'card pc' + (i.id === p.selId ? ' sel' : '')} key={i.id} onClick={() => p.setSelId(i.id)}>
          <div className="pico"><ProfileIcon p={i} /><span className="ld">{LN[i.loader] ?? i.loader}</span></div>
          <div className="cb"><h3>{i.name}</h3><p>MC {i.mc}{i.loaderVersion ? ` · ${i.loaderVersion}` : ''} · {i.mods.length} mod{i.content?.length ? ` · ${i.content.length} içerik` : ''}{i.pack ? ' · paket' : ''}</p>
            <div className="meta">
              <span className="acts2">
                <button className="btn g sm" onClick={e => { e.stopPropagation(); setForm({ inst: i }) }}>Düzenle</button>
                <button className="btn g sm" disabled={busy === i.id} onClick={e => { e.stopPropagation(); void dup(i) }}>Çoğalt</button>
                <button className="btn g sm" disabled={busy === i.id} onClick={e => { e.stopPropagation(); void exp(i) }}>Dışa aktar</button>
                <button className="btn g sm" onClick={e => { e.stopPropagation(); void del(i) }}>Sil</button>
              </span>
              <span className="acts2">
                <button className="btn g sm" onClick={e => { e.stopPropagation(); p.setSelId(i.id); go('packs') }}>Modlar</button>
                {i.pack && <button className="btn g sm" disabled={busy === i.id} onClick={e => { e.stopPropagation(); void packUp(i) }}>Paketi güncelle</button>}
              </span>
              <button className="btn" disabled={!canPlay} onClick={e => { e.stopPropagation(); play(i) }}>OYNA</button></div></div>
        </div>))}</div>
      {form && <ProfileForm g={g} inst={form.inst} toast={toast} onClose={() => setForm(null)} onSaved={i => { put(i); p.setSelId(i.id); setForm(null); toast(form.inst ? 'Profil kaydedildi.' : `“${i.name}” oluşturuldu.`) }} />}
    </section>
  )
}
