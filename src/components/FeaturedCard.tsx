import { useState } from 'react'
import { Thumb } from './Thumb'
import { Ic } from './ui'

// Düşük çözünürlüklü ikon asla doğal boyutundan büyütülmez (pikselleşme/orantısızlık olmaz); görsel yoksa tema gradyanı üzerinde net gösterilir
export function FallbackIcon({ src, max = 96 }: { src: string | null; max?: number }) {
  const [px, setPx] = useState(Math.min(64, max)), [bad, setBad] = useState(false)
  if (!src || bad) return <Ic n="box" size={44} className="fbic" />
  return <img className="fbic" alt="" src={src} width={px} height={px} style={{ width: px, height: px }} loading="lazy" decoding="async" onLoad={e => { const w = (e.currentTarget as unknown as HTMLImageElement).naturalWidth; if (w) setPx(Math.min(max, Math.max(24, w))) }} onError={() => setBad(true)} />
}
const fmt = new Intl.NumberFormat('tr-TR', { notation: 'compact' })
// Tüm içerik türleri için ortak öne çıkan kart: sabit yükseklik, görsel yoksa/yüklenemezse tema gradyanı + büyük simge
export default function FeaturedCard({ h, desc, installed, onOpen }: { h: ModHit; desc: string; installed: boolean; onOpen: () => void }) {
  const [bad, setBad] = useState(false), cover = h.cover && !bad ? h.cover : null
  return (
    <div className={'fcard' + (cover ? ' hasimg' : ' noimg')} role="button" tabIndex={0} onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen() } }}>
      {cover ? <img className="fbg" alt="" src={cover} loading="lazy" decoding="async" onError={() => setBad(true)} /> : <div className="fbg fall"><FallbackIcon src={h.icon} /></div>}
      <div className="fshade" />
      <span className="fbadge">ÖNE ÇIKAN</span>
      <div className="fbody">
        <Thumb src={h.icon} name={h.title} size={64} />
        <div className="ftxt"><h2>{h.title}</h2><p>{desc}</p>
          <div className="chips"><span><Ic n="download" size={12} /> {fmt.format(h.downloads)}</span><span><Ic n="star" size={12} /> {fmt.format(h.follows)}</span><span>{h.author}</span></div></div>
        <button className={'btn' + (installed ? ' ok' : '')} onClick={e => { e.stopPropagation(); onOpen() }}>{installed ? 'KURULU ✓' : 'İNCELE / KUR'}</button>
      </div>
    </div>
  )
}
