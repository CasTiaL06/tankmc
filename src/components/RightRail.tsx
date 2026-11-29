import { useEffect, useState } from 'react'

// Sağ sütun: Mojang'ın resmî sürüm notları (Türkçeye çevrilmiş)
export default function RightRail() {
  const [news, setNews] = useState<NewsItem[]>([])
  useEffect(() => { window.tank?.news.get().then(r => { if (r.ok) setNews(r.news) }) }, [])
  if (!news.length) return null
  return (
    <aside className="rail2">
      <div className="wd"><h4>Duyurular</h4>
        {news.slice(0, 3).map(n => <div key={n.version + n.title} className="nw">{n.image && <img alt="" src={n.image} />}<b>{n.title}</b><p>{n.text}</p><span className="st">{n.date ?? ''}</span></div>)}</div>
    </aside>
  )
}
