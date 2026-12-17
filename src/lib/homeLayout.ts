// Ana sayfa sağ sütunu: duyurular ve son güncellenenler bağımsız; ikisi de kapalıysa sütun hiç oluşturulmaz.
export const homeLayout = (news: boolean, ups: boolean) => ({ rail: news || ups, news, ups })
