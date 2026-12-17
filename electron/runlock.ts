// Oyun hazırlanırken/çalışırken o profilin dosyalarına (mod, içerik) müdahale edilmez.
let active: { instId: string | null } | null = null
export const setActive = (instId: string | null) => { active = { instId } }
export const clearActive = () => { active = null }
export const activeInst = () => (active ? active.instId : undefined)
export function assertFree(instId: string) {
  if (active && active.instId === instId) throw new Error('Bu profil için oyun hazırlanıyor veya çalışıyor; mod ve içerik değişikliği oyun kapandıktan sonra yapılabilir.')
}
