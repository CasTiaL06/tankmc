// Mod Kütüphanesi sonuç alanının tek bir durumu olur: boş ekran yalnızca GERÇEKTEN sonuç yokken gösterilir.
export type ListStatus = 'error' | 'skeleton' | 'empty' | 'list'
export function listStatus(o: { err: boolean; loading: boolean; hitsKey: string; key: string; shown: number }): ListStatus {
  if (o.err) return 'error'
  if (o.shown > 0) return 'list'                          // eldeki sonuçlar (bayat olsa bile) silinmez; yenileme arka planda
  if (o.loading || o.hitsKey !== o.key) return 'skeleton' // bu sekme/arama için henüz yanıt gelmedi
  return 'empty'                                          // yanıt geldi ve gerçekten boş
}
// Aktif sekmeye tekrar tıklamak hiçbir şeyi değiştirmez
export const nextTab = <T,>(cur: T, k: T): T => (k === cur ? cur : k)
