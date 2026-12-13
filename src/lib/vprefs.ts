// Favori ve son kullanılan Minecraft sürümleri (yalnızca bu bilgisayarda, localStorage)
const read = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[\w.\- ]{1,60}$/.test(x)).slice(0, 40) : [] } catch { return [] } }
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* yok say */ } }
export const getFavs = () => read('tc.favv')
export const toggleFav = (id: string) => { const f = getFavs(), n = f.includes(id) ? f.filter(x => x !== id) : [id, ...f].slice(0, 30); write('tc.favv', n); return n }
export const getRecents = () => read('tc.recv')
export const pushRecent = (id: string) => write('tc.recv', [id, ...read('tc.recv').filter(x => x !== id)].slice(0, 6))
// Son kullanılanlar: tek sürümü çıkarma / tümünü temizleme (sürüm dosyalarına dokunmaz; favorilerden bağımsız)
export const removeRecent = (id: string) => write('tc.recv', read('tc.recv').filter(x => x !== id))
export const clearRecents = () => write('tc.recv', [])
