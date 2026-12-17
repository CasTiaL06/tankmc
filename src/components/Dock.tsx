import { useState } from 'react'
import type { Game } from '../lib/useGame'
import type { Dl } from '../lib/useDownloads'
import type { Profiles } from '../lib/useProfiles'
import type { Target } from '../lib/useTarget'
import { fmtSpeed } from '../lib/fmt'
import { Ic, PopMenu, Tip } from './ui'
import type { MenuItem } from './ui'

// Alt çubuk: başlatılacak hedef (profil/sürüm/yükleyici), gerçek hazır durumu, indirme ilerlemesi ve başlatma
export default function Dock({ g, dl, p, t, go }: { g: Game; dl: Dl; p: Profiles; t: Target; go: (k: 'downloads' | 'settings') => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null)
  const act = dl.active.find(x => x.kind === 'game' || x.kind === 'pack'), pct = act && act.total > 0 ? Math.min(100, (act.done / act.total) * 100) : null
  const short: Record<string, string> = { 'no-java': 'Java seçilmedi', 'bad-java': 'Java kullanılamıyor', 'old-java': 'Java sürümü yetersiz' }
  const jmsg = t.blocked && t.check && !t.check.ok ? t.check.message : ''
  const state = !window.tank ? 'Başlatma yalnızca masaüstü uygulamasında çalışır' : g.live ? 'Oyun açık' : g.busy ? 'Hazırlanıyor…' : t.loading ? 'Yükleniyor…' : t.ready === 'ready' ? 'Hazır' : t.ready === 'download' ? 'İlk başlatmada indirilecek' : 'İlk başlatmada denetlenecek'
  const items: MenuItem[] = [...(p.insts ?? []).map(i => ({ label: `${i.name} · ${i.mc} ${i.loader === 'vanilla' ? '' : i.loader}`.trim(), icon: t.r.inst?.id === i.id ? 'check' : 'play', onClick: () => t.selectProfile(i.id) })), { label: `Vanilla · Minecraft ${g.ver || '…'}`, icon: t.r.kind === 'vanilla' ? 'check' : 'box', sep: !!p.insts?.length, onClick: () => t.selectVanilla() }]
  return (
    <footer className="dock">
      <svg className="cube" viewBox="0 0 44 44"><path d="M22 4l16 9v18l-16 9-16-9V13z" fill="#6b4a2b" /><path d="M22 4l16 9-16 9-16-9z" fill="#5da130" /><path d="M6 13l16 9v18L6 31z" fill="#7a5532" /><path d="M38 13l-16 9v18l16-9z" fill="#5b3d22" /></svg>
      <div className="dm"><b onClick={() => go('downloads')} style={{ cursor: 'pointer' }} title={t.r.kind === 'profile' ? `Profil: ${t.label}` : 'Vanilla (profilsiz) başlatma'}>{t.loading ? 'Yükleniyor…' : t.r.kind === 'profile' ? t.label : 'Vanilla'}<span className="dsub"> · {t.summary}</span></b>
        {g.busy && !g.live ? <><div className={'dbar' + (pct === null ? ' ind' : '')}><i style={pct === null ? undefined : { width: pct + '%' }} /></div><span className="st">{g.prog?.text ?? ''}{act && act.speed > 0 ? ` · ${fmtSpeed(act.speed)}` : ''}</span></>
          : jmsg ? <Tip text={jmsg}><span className="jchip"><Ic n="warn" size={13} />{short[(t.check as { code: string }).code] ?? 'Başlatılamıyor'}</span></Tip> : <span className={'st dstate ' + (g.live || t.ready === 'ready' ? 'ok' : '')} title={state}>{state}</span>}</div>
      {t.blocked && !g.busy && <button className="btn g sm" onClick={() => { try { localStorage.setItem('tc.settab', 'Java') } catch { /* yok say */ } go('settings') }}>Java ayarları</button>}
      {g.busy && !g.live && act && <><span className="pct">{pct === null ? '' : `%${pct.toFixed(0)}`}</span><button className="btn g" style={{ minWidth: 0 }} onClick={() => dl.cancel(act.id)}>İPTAL</button></>}
      <div style={{ position: 'relative', display: 'flex', gap: 6 }}>
        <button className="play sm" onClick={() => t.play()} disabled={g.busy || t.loading || t.blocked || (t.r.kind === 'vanilla' && !g.ver)} title={t.blocked ? 'Java sorunu çözülene kadar başlatılamaz' : undefined}>{g.live ? 'OYUN AÇIK' : g.busy ? 'HAZIRLANIYOR' : 'OYUNU BAŞLAT'}</button>
        <button className="ib chev" title="Ne başlatılsın?" aria-haspopup="menu" aria-label="Başlatma hedefini değiştir" onClick={e => setRect(rect ? null : (e.currentTarget as unknown as HTMLElement).getBoundingClientRect())}><Ic n="chev" size={16} /></button>
        {rect && <PopMenu anchor={rect} items={items} onClose={() => setRect(null)} />}
      </div>
    </footer>
  )
}
