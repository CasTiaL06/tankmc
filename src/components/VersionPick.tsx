import { useState } from 'react'
import { VK_TR } from '../lib/labels'

const ORDER: VKind[] = ['release', 'snapshot', 'pre', 'rc', 'old']
const ls = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
// Minecraft sürüm seçici: tür süzgeci (kararlı, snapshot, ön sürüm, sürüm adayı, eski) + sürüm listesi. allowed verilirse yalnızca o sürümler gösterilir.
export default function VersionPick({ all, value, onChange, allowed, disabled }: { all: GameVer[]; value: string; onChange: (v: string) => void; allowed?: Set<string> | null; disabled?: boolean }) {
  const [kind, setKind] = useState<string>(ls('tc.vk') ?? 'release')
  const ok = (v: GameVer) => !allowed || allowed.has(v.id)
  const list = all.filter(v => ok(v) && (kind === 'all' || v.kind === kind))
  const cur = all.find(v => v.id === value)
  const items = cur && !list.some(v => v.id === value) ? [cur, ...list] : list
  return (<>
    <select value={kind} disabled={disabled} title="Sürüm türü" onChange={e => { setKind(e.target.value); try { localStorage.setItem('tc.vk', e.target.value) } catch { /* yok say */ } }}>
      <option value="all">Tümü</option>{ORDER.map(k => <option key={k} value={k}>{VK_TR[k]}</option>)}
    </select>
    <select value={value} disabled={disabled} title="Minecraft sürümü" onChange={e => onChange(e.target.value)}>
      {items.length ? items.map(v => <option key={v.id} value={v.id}>{v.id}{v.kind === 'old' ? ' · eski' : ''}</option>) : <option value="">Sürüm yok</option>}
    </select>
  </>)
}
