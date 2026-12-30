import { memo, useState } from 'react'
import ProfileIcon from '../components/ProfileIcon'
import ProfileForm from '../components/ProfileForm'
import PageHead from '../components/PageHead'
import ProfileMods from '../components/ProfileMods'
import { Empty, Ic, IconBtn, MoreMenu, PopMenu, Skeleton, confirmDialog } from '../components/ui'
import type { MenuItem } from '../components/ui'
import { LN } from '../lib/labels'
import type { Game } from '../lib/useGame'
import type { Profiles } from '../lib/useProfiles'
import type { Target } from '../lib/useTarget'

const Card = memo(function Card({ i, sel, target, busy, canPlay, items, onSel, onPlay, onMods, onCtx }: { i: Inst; sel: boolean; target: boolean; busy: boolean; canPlay: boolean; items: MenuItem[]; onSel: () => void; onPlay: () => void; onMods: () => void; onCtx: (e: { clientX: number; clientY: number; preventDefault(): void }) => void }) {
  return (
    <div className={'pcard' + (sel ? ' sel' : '') + (busy ? ' busy' : '')} onClick={onSel} onContextMenu={onCtx} aria-label={i.name}>
      <div className="pthumb"><ProfileIcon p={i} /><span className="ld">{LN[i.loader] ?? i.loader}</span>{target && <span className="ptg">Başlatılacak</span>}</div>
      <div className="pbody">
        <h3 title={i.name}>{i.name}</h3>
        <div className="chips"><span>MC {i.mc}</span><span>{LN[i.loader] ?? i.loader}{i.loaderVersion ? ` ${i.loaderVersion}` : ''}</span><span>{i.mods.length} mod</span>{!!i.content?.length && <span>{i.content.length} içerik</span>}{i.pack && <span>paket</span>}</div>
        <div className="pact">
          <button className="btn pplay" disabled={!canPlay} onClick={e => { e.stopPropagation(); onPlay() }}><Ic n="play" size={14} /> OYNA</button>
          <IconBtn icon="mods" tip="Mod yönetimi" onClick={onMods} />
          <MoreMenu items={items} tip="Diğer işlemler" />
        </div>
      </div>
    </div>
  )
})

// Profiller: her biri bağımsız bir Minecraft örneği (kendi sürümü, yükleyicisi, modları, dünyaları, RAM/Java ayarı)
export default function Library({ toast, g, p, t, go }: { toast: (m: string) => void; g: Game; p: Profiles; t: Target; go: (k: 'packs') => void }) {
  const [q, setQ] = useState(''), [form, setForm] = useState<{ inst?: Inst } | null>(null), [busy, setBusy] = useState<string | null>(null), [modsFor, setModsFor] = useState<string | null>(null), [ctx, setCtx] = useState<{ x: number; y: number; i: Inst } | null>(null)
  const api = window.tank
  if (!api) return <section className="view on"><PageHead title="Kütüphane" sub="Profiller yalnızca masaüstü uygulamasında kullanılabilir." /></section>
  const L = (p.insts ?? []).filter(i => i.name.toLowerCase().includes(q.toLowerCase()))
  const put = (i: Inst) => p.setInsts(l => (l ? (l.some(x => x.id === i.id) ? l.map(x => (x.id === i.id ? i : x)) : [...l, i]) : [i]))
  const play = (i: Inst) => { t.selectProfile(i.id); toast(`${i.name} başlatılıyor… İlerleme alt çubukta.`); void g.play(undefined, { version: i.mc, profileId: i.id, name: i.name }) }
  const del = async (i: Inst) => {
    if (!(await confirmDialog({ title: `“${i.name}” profili silinsin mi?`, text: 'Profil klasörü ve içindeki tüm dosyalar (modlar, ayarlar, dünyalar) kalıcı olarak silinir.', ok: 'Sil', danger: true }))) return
    const e = await p.remove(i.id); if (e) toast(e)
  }
  const dup = async (i: Inst) => { setBusy(i.id); const r = await api.prof.duplicate(i.id); setBusy(null); if (r.ok) { put(r.instance); toast(`“${r.instance.name}” oluşturuldu.`) } else toast(r.error) }
  const exp = async (i: Inst) => {
    const saves = await confirmDialog({ title: 'Dünyalar da dışa aktarılsın mı?', text: 'Dünyalarla birlikte dışa aktarma büyük bir dosya oluşturabilir.', ok: 'Dünyalarla birlikte', cancel: 'Dünyalar olmadan' })
    setBusy(i.id); const r = await api.prof.exportTo(i.id, saves); setBusy(null)
    if (!r.ok) toast(r.error); else if (!r.canceled) toast(`Dışa aktarıldı: ${r.files} dosya, ${((r.bytes ?? 0) / 1048576).toFixed(1)} MB`)
  }
  const imp = async () => { setBusy('import'); const r = await api.prof.importFrom(); setBusy(null); if (!r.ok) toast(r.error); else if (!r.canceled && r.instance) { put(r.instance); toast(`“${r.instance.name}” içe aktarıldı.`) } }
  const packUp = async (i: Inst) => {
    setBusy(i.id); const c = await api.pack.check(i.id)
    if (!c.ok) { setBusy(null); return toast(c.error) }
    if (!c.latest) { setBusy(null); return toast('Paket güncel.') }
    if (!(await confirmDialog({ title: `Yeni paket sürümü var: ${c.latest.number}`, text: 'Eski paket dosyaları değişir; senin eklediğin modlar, dünyaların ve düzenlediğin ayar dosyaları korunur.', ok: 'Güncelle' }))) { setBusy(null); return }
    const r = await api.pack.update(i.id, c.latest.id); setBusy(null)
    if (r.ok) { put(r.instance); toast('Paket güncellendi.') } else toast(r.error)
  }
  const mods = (i: Inst) => { t.selectProfile(i.id); setModsFor(i.id) } // Kütüphane'den ayrılmadan profile özel mod yönetim penceresi
  const menu = (i: Inst): MenuItem[] => [
    { label: 'Mod yönetimi', icon: 'mods', onClick: () => mods(i) }, { label: 'Düzenle', icon: 'edit', onClick: () => setForm({ inst: i }) }, { label: 'Çoğalt', icon: 'copy', onClick: () => void dup(i) }, { label: 'Dışa aktar', icon: 'export', onClick: () => void exp(i) },
    ...(i.pack ? [{ label: 'Paketi güncelle', icon: 'refresh', onClick: () => void packUp(i) }] : []), { label: 'Sil', icon: 'trash', danger: true, sep: true, onClick: () => void del(i) }]
  const canPlay = !g.busy && !g.live
  return (
    <section className="view on">
      <PageHead title="Kütüphane" sub="Profillerin: her biri kendi sürümü, modları ve dünyalarıyla ayrı çalışır" />
      <div className="tools">
        <label className="srch"><Ic n="search" size={15} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Profil ara…" aria-label="Profil ara" /></label>
        <button className="btn g" disabled={busy === 'import'} onClick={() => void imp()}><Ic n="import" size={14} /> İÇE AKTAR</button>
        <button className="btn" onClick={() => setForm({})}>+ YENİ PROFİL</button>
      </div>
      {!p.insts && <div className="pgrid">{[0, 1, 2].map(i => <div key={i} className="pcard"><Skeleton h={120} r={0} /><div className="pbody"><Skeleton w="60%" h={16} /><Skeleton w="80%" h={12} /></div></div>)}</div>}
      {p.insts && !L.length && <Empty icon="folder" title={p.insts.length ? 'Aramanla eşleşen profil yok' : 'Henüz profilin yok'} text={p.insts.length ? undefined : '“Yeni profil” ile başla, bir profili içe aktar veya Mod Kütüphanesi’nden bir mod paketi kur.'} action={!p.insts.length ? <button className="btn" onClick={() => setForm({})}>+ YENİ PROFİL</button> : undefined} />}
      <div className="pgrid">{L.map(i => <Card key={i.id} i={i} sel={i.id === p.selId} target={t.r.inst?.id === i.id} busy={busy === i.id} canPlay={canPlay} items={menu(i)} onSel={() => t.selectProfile(i.id)} onPlay={() => play(i)} onMods={() => mods(i)} onCtx={e => { e.preventDefault(); setCtx({ x: e.clientX, y: e.clientY, i }) }} />)}</div>
      {modsFor && p.insts?.find(x => x.id === modsFor) && <ProfileMods inst={p.insts.find(x => x.id === modsFor)!} g={g} toast={toast} put={put} onClose={() => setModsFor(null)} onAdd={() => { setModsFor(null); t.selectProfile(modsFor); go('packs') }} />}
      {ctx && <PopMenu at={{ x: ctx.x, y: ctx.y }} items={menu(ctx.i)} onClose={() => setCtx(null)} />}
      {form && <ProfileForm g={g} inst={form.inst} toast={toast} onClose={() => setForm(null)} onSaved={i => { put(i); t.selectProfile(i.id); setForm(null); toast(form.inst ? 'Profil kaydedildi.' : `“${i.name}” oluşturuldu.`) }} />}
    </section>
  )
}
