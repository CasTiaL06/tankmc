import { TRUSTED_HOSTS, safeUrl } from './md'
import { confirmDialog } from '../components/ui'

// Harici bağlantı: yalnızca https; bilinen siteler doğrudan, diğerleri adres gösterilerek onayla açılır (varsayılan tarayıcıda)
export async function openLink(url: string): Promise<void> {
  const u = safeUrl(url); if (!u) return
  const host = new URL(u).hostname
  if (!TRUSTED_HOSTS.includes(host) && !(await confirmDialog({ title: 'Harici bağlantıyı aç?', text: `${host}\n\nBu bağlantı TankClient dışında, varsayılan tarayıcında açılır.`, ok: 'Aç' }))) return
  await window.tank?.mods.open(u)
}
