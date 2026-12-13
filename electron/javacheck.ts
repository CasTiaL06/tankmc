// Başlatma öncesi Java ön kontrolü (arka uç): otomatik Java kapalıyken geçersiz/uyumsuz Java ile oyun başlatılmaz.
export type JavaCheck = { ok: true; warn?: string } | { ok: false; code: 'no-java' | 'bad-java' | 'old-java'; message: string }
type Validate = (p: string) => Promise<{ ok: true; info: { major: number } } | { ok: false; error: string }>
export async function javaCheck(i: { auto: boolean; javaPath: string; need: number | null; mc: string; fromProfile?: boolean }, validate: Validate): Promise<JavaCheck> {
  if (i.auto) return { ok: true }
  const where = i.fromProfile ? 'Profildeki Java' : 'Seçili Java'
  if (!i.javaPath) return { ok: false, code: 'no-java', message: 'Otomatik Java yönetimi kapalı ve bir Java seçilmedi. Ayarlar → Java’dan bir Java seç veya otomatik yönetimi aç.' }
  const v = await validate(i.javaPath)
  if (!v.ok) return { ok: false, code: 'bad-java', message: `${where} kullanılamıyor: ${v.error}. Ayarlar → Java’dan başka bir Java seç veya otomatik yönetimi aç.` }
  if (i.need && v.info.major < i.need) return { ok: false, code: 'old-java', message: `${where} (Java ${v.info.major}), Minecraft ${i.mc} için yetersiz: Java ${i.need} gerekir. Ayarlar → Java’dan uygun bir Java seç veya otomatik yönetimi aç.` }
  return { ok: true, warn: i.need && v.info.major > i.need ? `Java ${v.info.major}, gereken sürümden (${i.need}) yeni; genelde çalışır ama garanti değildir.` : undefined }
}
