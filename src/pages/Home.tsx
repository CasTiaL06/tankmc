import { useEffect, useState } from 'react'
import hero from '../assets/hero.jpg'
import type { Game } from '../lib/useGame'
import type { Page } from '../lib/nav'
import type { Target } from '../lib/useTarget'
import { ICONS } from '../lib/icons'

const dur = (ms: number) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa ${m % 60} dk` }
const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact' })

export default function Home({ go, g, t }: { go: (p: Page) => void; g: Game; t: Target }) {
  const [st, setSt] = useState<PlayStats | null>(null)
  useEffect(() => { window.tank?.stats.get().then(r => { if (r.ok) setSt(r.stats) }) }, [g.live])
  const busy = g.busy || t.preparing
  const tiles: [string, string, () => void][] = [['Kütüphane', 'library', () => go('library')], ['Sunucu Ekle', 'servers', () => go('servers')], ['İndirmeler', 'downloads', () => go('downloads')], ['Ayarlar', 'settings', () => go('settings')]]
  const foNote = !t.fo ? 'kapalı' : t.info && !t.supported && !t.useFo ? 'bu sürümde yok' : 'açık'
  return (
    <section className="view on">
      <div className="hero">
        <div className="art" style={{ backgroundImage: `url(${hero})` }} />
        <div className="hc"><span className="tag">MINECRAFT JAVA LAUNCHER</span>
          <h2>Minecraft’ta<span>Yeni Bir Deneyim</span></h2>
          <p className="st" style={{ margin: 0 }}>Sürümünü seç; Fabulously Optimized o sürüm için otomatik kurulur ve onunla girersin.</p>
          <div className="row">
            <button className="play" onClick={() => void t.play()} disabled={busy}><svg viewBox="0 0 24 24"><path d="M6 3l15 9-15 9z" /></svg>{g.live ? 'OYUN AÇIK' : t.preparing ? 'KURULUYOR' : g.busy ? 'HAZIRLANIYOR' : 'OYUNA BAŞLA'}</button>
            <select value={g.ver} disabled={busy} title="Minecraft sürümü" onChange={e => g.setVer(e.target.value)}>
              {g.vers.length ? g.vers.map(v => <option key={v} value={v}>Minecraft {v}{t.fo && t.info ? (t.info.versions.includes(v) ? ' · FO' : ' · Vanilla') : ''}</option>) : <option value={g.ver}>{window.tank ? 'Sürümler yükleniyor…' : 'Sürüm yok'}</option>}
            </select>
            <button className={'pill' + (t.useFo ? ' fo' : '')} title="Fabulously Optimized ile oyna" onClick={() => t.setFo(!t.fo)}><svg viewBox="0 0 24 24"><path d={t.fo ? 'M5 12l5 5 9-10' : 'M6 6l12 12M18 6L6 18'} /></svg>Fabulously Optimized: {foNote}</button>
          </div>
        </div>
        <div className="stats">
          <div><b>{st ? dur(st.totalMs) : '—'}</b><span>Toplam oyun süresi</span></div>
          <div><b>{st ? st.count : '—'}</b><span>Oyun oturumu</span></div>
        </div>
      </div>
      <h2 className="sec">Hızlı işlemler</h2>
      <div className="qa">
        {tiles.map(([n, ic, fn]) => <button key={n} className="qt" onClick={fn}><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[ic] }} />{n}</button>)}
        <div className="qt qlast"><div><span className="st">Son oynanan</span><b>{g.last ?? 'Henüz oynanmadı'}</b></div><button className="btn" disabled={busy || !g.ver} onClick={() => void t.play()}>DEVAM ET</button></div>
      </div>
      {t.info && <>
        <h2 className="sec">Fabulously Optimized</h2>
        <div className="card fo"><div className="cv">{(t.info.cover ?? t.info.icon) && <img alt="" src={(t.info.cover ?? t.info.icon) as string} />}</div>
          <div className="cb"><h3>{t.info.title}</h3><p>{t.info.desc}</p>
            <div className="meta"><div className="chips"><span>⬇ {compact.format(t.info.downloads)}</span><span>♥ {compact.format(t.info.follows)}</span><span>{t.info.versions.length} Minecraft sürümü</span></div></div></div></div>
      </>}
    </section>
  )
}
