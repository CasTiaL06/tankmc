import { memo } from 'react'
import { scene, Biome } from '../lib/scene'

const BIOMES: Biome[] = ['grass', 'nether', 'end', 'snow', 'desert', 'cave']
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
// İçerik simgesi: görsel yoksa/yüklenemezse isme göre üretilen sahne gösterilir; boyut sabittir (yükleme sırasında kayma olmaz)
export const Thumb = memo(function Thumb({ src, name, size = 52 }: { src: string | null; name: string; size?: number }) {
  const fb = <div className="th" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: scene(hash(name) % 997, BIOMES[hash(name) % 6]) }} />
  return src ? <img className="th" style={{ width: size, height: size }} alt="" src={src} loading="lazy" decoding="async" onError={e => { const t = e.currentTarget as unknown as HTMLElement; t.style.visibility = 'hidden' }} /> : fb
})
