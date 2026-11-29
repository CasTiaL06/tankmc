import type { Game } from '../lib/useGame'
import type { Dl } from '../lib/useDownloads'
import type { Target } from '../lib/useTarget'
import { fmtSpeed } from '../lib/fmt'

// Alt çubuk: seçili sürümün durumu, gerçek indirme ilerlemesi ve hızlı başlatma
export default function Dock({ g, dl, t, go }: { g: Game; dl: Dl; t: Target; go: (k: 'downloads') => void }) {
  const busy = g.busy || t.preparing
  const act = dl.active.find(x => x.kind === 'game' || x.kind === 'pack'), pct = act && act.total > 0 ? Math.min(100, (act.done / act.total) * 100) : null
  const status = !window.tank ? 'Başlatma yalnızca masaüstü uygulamasında çalışır' : g.live ? `${t.label} · oyun açık` : t.preparing ? `${t.label} kuruluyor…` : g.busy ? `${t.label} hazırlanıyor…` : g.ver ? `${t.label} hazır` : 'Sürümler yükleniyor…'
  return (
    <footer className="dock">
      <svg className="cube" viewBox="0 0 44 44"><path d="M22 4l16 9v18l-16 9-16-9V13z" fill="#6b4a2b" /><path d="M22 4l16 9-16 9-16-9z" fill="#5da130" /><path d="M6 13l16 9v18L6 31z" fill="#7a5532" /><path d="M38 13l-16 9v18l16-9z" fill="#5b3d22" /></svg>
      <div className="dm"><b onClick={() => go('downloads')} style={{ cursor: 'pointer' }}>{status}</b>
        {busy && !g.live && <><div className={'dbar' + (pct === null ? ' ind' : '')}><i style={pct === null ? undefined : { width: pct + '%' }} /></div>
          <span className="st">{g.prog?.text ?? ''}{act && act.speed > 0 ? ` · ${fmtSpeed(act.speed)}` : ''}</span></>}</div>
      {busy && !g.live && act && <><span className="pct">{pct === null ? '' : `%${pct.toFixed(0)}`}</span><button className="btn g" style={{ minWidth: 0 }} onClick={() => dl.cancel(act.id)}>İPTAL</button></>}
      <button className="play sm" onClick={() => void t.play()} disabled={busy}>{g.live ? 'OYUN AÇIK' : t.preparing ? 'KURULUYOR' : g.busy ? 'HAZIRLANIYOR' : 'OYUNU BAŞLAT'}</button>
    </footer>
  )
}
