import { useEffect, useState } from 'react'
import hero from '../assets/hero.jpg'
import type { Game } from '../lib/useGame'
import type { Page } from '../lib/nav'
import type { Target } from '../lib/useTarget'
import type { Profiles } from '../lib/useProfiles'
import { ICONS } from '../lib/icons'
import { LN } from '../lib/labels'
import { FallbackIcon } from '../components/FeaturedCard'
import VersionPicker from '../components/VersionPicker'
import { Ic, Select, Skeleton } from '../components/ui'
import { useFeatured } from '../lib/featuredStore'
import type { Opt } from '../components/ui'

const dur = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk` }
const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact' })

// Modrinth'in en çok indirilen modları: kayıtlı kopya anında, güncel veri arka planda; görseller diskten (sabit boyutlu kartlar, yüklenirken kayma yok)
function Featured({ go, wide }: { go: (p: Page) => void; wide: boolean }) {
  const f = useFeatured(), hits = f.hits.slice(0, wide ? 4 : 3), img = (u: string | null) => (u ? f.imgs[u] : undefined)
  return (<>
    <h2 className="sec">Öne çıkanlar<a className="lnk" style={{ marginLeft: 'auto', textTransform: 'none', letterSpacing: 0 }} onClick={() => go('packs')}>Tümünü gör →</a></h2>
    <div className={'grid fgrid' + (wide ? ' wide' : '')}>{hits.length ? hits.map(h => (
      <div className="card" key={h.id}><div className="cv"><span className="ld">Mod</span>{img(h.cover) ? <img alt="" src={img(h.cover)} decoding="async" /> : <div className="fbg fall"><FallbackIcon src={img(h.icon) ?? null} /></div>}</div>
        <div className="cb"><h3>{h.title}</h3><p>{f.tr[h.desc] ?? h.desc}</p><div className="meta"><div className="chips"><span>⬇ {compact.format(h.downloads)}</span><span>{h.author}</span></div><button className="btn g" onClick={() => go('packs')}>Kütüphane</button></div></div></div>))
      : Array.from({ length: wide ? 4 : 3 }, (_, i) => <div className="card skc" key={i}><div className="cv"><div className="fbg fall" /></div><div className="cb"><Skeleton w="50%" h={16} /><Skeleton h={12} /><Skeleton w="70%" h={12} /></div></div>)}</div>
  </>)
}

export default function Home({ go, g, t, p, onNewProfile, wide }: { go: (p: Page) => void; g: Game; t: Target; p: Profiles; onNewProfile: () => void; wide: boolean }) {
  const [st, setSt] = useState<PlayStats | null>(null)
  useEffect(() => { window.tank?.stats.get().then(r => { if (r.ok) setSt(r.stats) }) }, [g.live])
  const tiles: [string, string, () => void][] = [['Mod Kütüphanesi', 'puzzle', () => go('packs')], ['Sunucu Ekle', 'servers', () => go('servers')], ['Profil Oluştur', 'library', onNewProfile], ['Ayarlar', 'settings', () => go('settings')]]
  const opts: Opt[] = [...(p.insts ?? []).map(i => ({ value: 'p:' + i.id, label: i.name, hint: `${i.mc} · ${LN[i.loader] ?? i.loader}`, group: 'Profillerim' })), { value: 'v', label: 'Vanilla (profilsiz)', hint: g.ver ? 'Minecraft ' + g.ver : '', group: 'Vanilla' }]
  const cur = t.r.kind === 'profile' ? 'p:' + t.r.inst!.id : 'v'
  return (
    <section className="view on">
      <div className="hero">
        <div className="art" style={{ backgroundImage: `url(${hero})` }} />
        <div className="hc"><span className="tag">MINECRAFT JAVA LAUNCHER</span>
          <h2>Minecraft’ta<span>Yeni Bir Deneyim</span></h2>
          <p className="st" style={{ margin: 0 }}>Vanilla, modlu veya hazır mod paketiyle oyna; profilini ya da sürümünü seç.</p>
          <div className="row hrow">
            <button className="play" onClick={() => t.play()} disabled={g.busy || t.loading || t.blocked}><Ic n="play" size={18} />{g.live ? 'OYUN AÇIK' : g.busy ? 'HAZIRLANIYOR' : 'OYUNA BAŞLA'}</button>
            <Select value={cur} options={opts} disabled={g.busy} title="Ne başlatılsın?" minWidth={260} className="hsel" onChange={v => { if (v === 'v') t.selectVanilla(); else t.selectProfile(v.slice(2)) }} />
            {t.r.kind === 'vanilla' && <VersionPicker all={g.all} value={g.ver} onChange={v => { g.setVer(v); t.selectVanilla(v) }} disabled={g.busy} />}
          </div>
          {t.check && !t.check.ok && <div className="cmsg bad hmsg"><Ic n="warn" size={15} /><span>{t.check.message}</span><button className="btn g sm" onClick={() => { try { localStorage.setItem('tc.settab', 'Java') } catch { /* yok say */ } go('settings') }}>Java ayarları</button></div>}
          <div className="chips hsum"><span>{t.loading ? 'Yükleniyor…' : t.summary}</span><span className={t.ready === 'ready' ? 'ok' : ''}>{t.loading ? '' : t.ready === 'ready' ? 'Hazır' : t.ready === 'download' ? 'İlk başlatmada indirilecek' : 'İlk başlatmada denetlenecek'}</span></div>
        </div>
        <div className="stats">
          <div><b>{st ? dur(st.totalMs) : '—'}</b><span>Toplam oyun süresi</span></div>
          <div><b>{st ? st.count : '—'}</b><span>Oyun oturumu</span></div>
        </div>
      </div>
      <h2 className="sec">Hızlı işlemler</h2>
      <div className="qa">
        {tiles.map(([n, ic, fn]) => <button key={n} className="qt" onClick={fn}><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[ic] }} />{n}</button>)}
        <div className="qt qlast"><div><span className="st">Son oynanan</span><b>{g.last ?? 'Henüz oynanmadı'}</b></div><button className="btn" disabled={g.busy || t.loading || t.blocked} onClick={() => t.play()}>{g.last ? 'DEVAM ET' : 'BAŞLAT'}</button></div>
      </div>
      <Featured go={go} wide={wide} />
    </section>
  )
}
