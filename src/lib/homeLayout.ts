// Ana sayfa ve Mod Kütüphanesi sağ sütunu: "Duyurular" ve "Son güncellenenler" ayarları HER İKİ sayfada geçerlidir.
// Ana sayfa: ikisinden biri açıksa sütun var. Mod Kütüphanesi: yalnızca "Son güncellenenler" gösterilir; kapalıysa sütun hiç oluşturulmaz (alan içeriğe döner).
export const homeLayout = (news: boolean, ups: boolean) => ({ rail: news || ups, news, ups })
export type RailPage = 'home' | 'packs'
export const railFor = (page: RailPage, news: boolean, ups: boolean) => (page === 'home' ? { show: news || ups, news, ups } : { show: ups, news: false, ups })
