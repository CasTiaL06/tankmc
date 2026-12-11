import { useEffect, useState } from 'react'
import { Slider } from './ui'

const gb = (mb: number) => +(mb / 1024).toFixed(2)
// Önerilen aralık: vanilla için 4–6 GB, modlu için 6–8 GB (sistem belleğine göre sınırlanır). 75% üzeri sistemi zorlar.
export function ramPlan(totalMb: number, maxMb: number, modded: boolean) {
  const recMin = Math.min(modded ? 6144 : 4096, maxMb), recMax = Math.min(modded ? 8192 : 6144, maxMb)
  return { recMin, recMax, warnAbove: Math.min(maxMb, Math.floor((totalMb * 0.75) / 256) * 256) }
}
export default function RamControl({ valueMb, onChange, totalMb, maxMb, modded = false, disabled }: { valueMb: number; onChange: (mb: number) => void; totalMb: number; maxMb: number; modded?: boolean; disabled?: boolean }) {
  const { recMin, recMax, warnAbove } = ramPlan(totalMb, maxMb, modded), v = Math.min(Math.max(valueMb, 1024), maxMb)
  const [txt, setTxt] = useState(String(gb(v)))
  useEffect(() => setTxt(String(gb(v))), [v])
  const commit = () => { const n = parseFloat(txt.replace(',', '.')); if (Number.isFinite(n)) onChange(Math.min(maxMb, Math.max(1024, Math.round((n * 1024) / 256) * 256))); else setTxt(String(gb(v))) }
  const warn = v < 2048 ? 'Çok düşük: oyun yavaş çalışır veya çökebilir.' : v > warnAbove ? 'Sistem belleğinin %75’inden fazlası: Windows ve diğer uygulamalar için yeterli bellek kalmayabilir.' : ''
  return (
    <div className="ramc">
      <div className="row" style={{ gap: 14 }}>
        <Slider value={v} min={1024} max={maxMb} step={256} onChange={onChange} disabled={disabled} label="Ayrılan RAM" format={x => `${gb(x)} GB`}
          zones={[{ from: 1024, to: Math.min(2048, maxMb), tone: 'bad' }, { from: recMin, to: recMax, tone: 'ok' }, ...(warnAbove < maxMb ? [{ from: warnAbove, to: maxMb, tone: 'bad' as const }] : [])]} />
        <span className="gbx"><input aria-label="RAM (GB)" disabled={disabled} value={txt} onChange={e => setTxt(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit() } }} /><small>GB</small></span>
      </div>
      <div className="chips"><span>Sistem: {gb(totalMb)} GB</span><span>Ayrılan: {gb(v)} GB</span><span className="ok">Önerilen: {gb(recMin)}–{gb(recMax)} GB</span></div>
      {warn && <p className="rwarn">{warn}</p>}
    </div>
  )
}
