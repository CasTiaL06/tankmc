// İçerik kaynakları: şimdilik yalnızca Modrinth çalışır. CurseForge resmî API anahtarı gerektirir; anahtar olmadan sahte entegrasyon yapılmaz.
export interface ProviderInfo { id: string; name: string; available: boolean; reason?: string }
export const PROVIDERS: ProviderInfo[] = [
  { id: 'modrinth', name: 'Modrinth', available: true },
  { id: 'curseforge', name: 'CurseForge', available: false, reason: 'CurseForge, resmî API anahtarı gerektirir; anahtar olmadan çalışan bir entegrasyon yapılamaz.' },
]
export interface ContentProvider {
  search(o: { query?: string; type?: string; mc?: string; loader?: string; category?: string; sort?: string; offset?: number }): Promise<{ total: number; hits: any[] }>
  detail(id: string): Promise<any>
}
// Kaynağa göre uygulamayı seçer; kullanılamayan kaynak için açıklayıcı hata verir
export function providerFor(id: unknown, impl: Record<string, ContentProvider>): ContentProvider {
  const pid = typeof id === 'string' && id ? id : 'modrinth', info = PROVIDERS.find(p => p.id === pid)
  if (!info) throw new Error('Bilinmeyen içerik kaynağı')
  if (!info.available || !impl[pid]) throw new Error(info.reason ?? 'Bu içerik kaynağı kullanılamıyor')
  return impl[pid]
}
