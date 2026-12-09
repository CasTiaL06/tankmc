// Modrinth kategori, istemci/sunucu ve sürüm türü değerlerinin Türkçe karşılıkları. Karşılığı olmayan kategoriler gösterilmez (İngilizce kalmasın).
export const CAT_TR: Record<string, string> = {
  adventure: 'Macera', cursed: 'Lanetli', decoration: 'Dekorasyon', economy: 'Ekonomi', equipment: 'Ekipman', food: 'Yemek', 'game-mechanics': 'Oyun mekaniği',
  library: 'Kütüphane', magic: 'Büyü', management: 'Yönetim', minigame: 'Mini oyun', mobs: 'Yaratıklar', optimization: 'Performans', social: 'Sosyal',
  storage: 'Depolama', technology: 'Teknoloji', transportation: 'Ulaşım', utility: 'Araçlar', worldgen: 'Dünya üretimi',
  challenging: 'Zorlayıcı', combat: 'Savaş', 'kitchen-sink': 'Karma', lightweight: 'Hafif', multiplayer: 'Çok oyunculu', quests: 'Görevler',
  cartoon: 'Çizgi film', fantasy: 'Fantastik', realistic: 'Gerçekçi', 'semi-realistic': 'Yarı gerçekçi', 'vanilla-like': 'Vanilla benzeri', atmosphere: 'Atmosfer', bloom: 'Işıma',
  'colored-lighting': 'Renkli ışık', foliage: 'Bitki örtüsü', 'path-tracing': 'Işın izleme', pbr: 'PBR', reflections: 'Yansımalar', shadows: 'Gölgeler',
  potato: 'Çok düşük sistem', low: 'Düşük sistem', medium: 'Orta sistem', high: 'Yüksek sistem', screenshot: 'Ekran görüntüsü',
  '8x-': '8x ve altı', '16x': '16x', '32x': '32x', '48x': '48x', '64x': '64x', '128x': '128x', '256x': '256x', '512x+': '512x ve üstü',
  audio: 'Ses', blocks: 'Bloklar', 'core-shaders': 'Çekirdek shaderlar', entities: 'Varlıklar', environment: 'Ortam', fonts: 'Yazı tipleri', gui: 'Arayüz', items: 'Eşyalar',
  locale: 'Dil', modded: 'Modlu', models: 'Modeller', simplistic: 'Sade', themed: 'Temalı', tweaks: 'İyileştirmeler',
}
export const SIDE: Record<string, string> = { required: 'Gerekli', optional: 'İsteğe bağlı', unsupported: 'Desteklenmiyor', unknown: 'Bilinmiyor' }
export const DEP_TR: Record<string, string> = { required: 'Gerekli', optional: 'İsteğe bağlı', incompatible: 'Uyumsuz', embedded: 'Gömülü' }
export const LN: Record<string, string> = { vanilla: 'Vanilla', fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' }
export const VK_TR: Record<VKind, string> = { release: 'Kararlı', snapshot: 'Snapshot', pre: 'Ön sürüm', rc: 'Sürüm adayı', old: 'Eski sürümler' }
export const KIND_TR: Record<string, string> = { mod: 'Modlar', modpack: 'Mod Paketleri', shader: 'Shader’lar', resourcepack: 'Kaynak Paketleri', datapack: 'Veri Paketleri' }
export const daysAgo = (iso: string): string => {
  const t = Date.parse(iso); if (!Number.isFinite(t)) return ''
  const d = Math.floor((Date.now() - t) / 86400000)
  return d <= 0 ? 'bugün' : d === 1 ? 'dün' : d < 30 ? `${d} gün önce` : d < 365 ? `${Math.floor(d / 30)} ay önce` : `${Math.floor(d / 365)} yıl önce`
}
