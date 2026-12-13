# Değişiklik günlüğü

## v0.1.9

### Hatalar ve temel nedenleri
- **İlk açılışta siyah ekran:** pencere, ilk kare çizilmeden gösteriliyordu (`show` varsayılan açık) ve başka pencerenin arkasında açılıp ilk kez öne gelen pencerede Chromium'un örtülü-pencere kareleri yenilenmiyordu. Pencere artık `ready-to-show` ile (4 sn güvenlik ağıyla) gösteriliyor; gösterim/odak/geri yüklemede `invalidate()` ile yeniden boyanıyor. GPU hızlandırması kapatılmadı, yapay bekleme yok.
- **Aktif sekmeye tekrar tıklayınca sonuçların kaybolması (Mod Paketleri, Shader’lar…):** aynı sekme seçilince sonuçlar temizleniyor ama arama anahtarı değişmediği için yeniden yükleme tetiklenmiyordu → “Sonuç bulunamadı”. Aktif sekme seçimi artık işlem yapmaz; boş ekran yalnızca o anahtar için yanıt gelmiş ve gerçekten sonuç yoksa gösterilir (yükleme / bayat / hata / boş ayrı durumlar).
- **Sunucu ikonu gecikmesi:** ikon yalnızca sunucu sorgusunun yanıtından geliyordu. Doğrulanmış (küçük, kare, gerçek PNG) ikonlar artık diske önbelleklenir ve Sunucular açılır açılmaz gösterilir; çevrimdışı sonuç ikonu silmez; sunucu silinince ikonu temizlenir; önbellek en çok 100 dosya / 3 MB.
- **Uzun sunucu sürümü kesiliyor / proxy uyarıları:** sürüm metni ayrıştırılıyor (Velocity/Bungee aralıkları, `x` jokerleri, renk kodları); kesin uyumlu / kesin uyumsuz / doğrulanamadı ayrımı; ayrıntı penceresinde tam metin ve görünür kapatma düğmesi.
- **Çift scrollbar, kesilen ana sayfa rozeti:** hem `main` hem sağ sütun ayrı kayıyordu ve hero içeriği mutlak konumlu (içerik büyüyünce üstten taşıyordu). Tek kaydırma alanı + akışlı hero.
- **Pikselli fallback ikonlar:** ikonlar doğal boyutlarından büyütülmüyor.
- **Java ön kontrolü:** otomatik Java kapalıyken Java seçilmemiş/geçersiz/yetersizse başlatma butonları devre dışı kalır, nedeni gösterilir; arka uç aynı denetimi yapar.
- **Bağımlılık güvenliği:** başka modların gerektirdiği mod kaldırılamaz/devre dışı bırakılamaz (onayla zorlanabilir); bağımlılığın belirttiği sürüm profille uyumsuzsa kurulmaz.

### Yeni
- Sürüm seçici: son kullanılanlardan tek tek kaldırma ve temizleme, “Kurulu” süzgeci (boyut, kullanan profiller), indirilen sürümü güvenli kaldırma (kullanımdaysa engellenir; yalnızca sürüm klasörü silinir).
- Tanılama: açılış türü (ilk / yeniden başlatma sonrası / normal / belirlenemedi), aşama süreleri (monotonic), ilk/son normal/ortalama, süreç belleği ve metrik uyarısı.
- Tooltip yaşam döngüsü: tıklama, tuş, kaydırma, odak kaybı, modal açılışı ve sekme gizlenmesinde kapanır.
- `npm test`: 24 test dosyası, 150 kontrol (Node 22.6+).

## v0.1.7

### Giderilen hatalar (temel nedenleriyle)
- **“Bu profille uyumlu sürüm yok” (Sodium, Fabric API, MC 1.21.4 Fabric):** ayrıntı paneli yalnızca ilk 100 sürüm kaydını alıyor ve uyumluluğu bu kırpılmış listede arıyordu; Sodium gibi 250+ sürümlü modlarda uyumlu sürümler listenin çok gerisinde kalıyordu. Artık uyumlu sürümler Modrinth’te Minecraft sürümü + yükleyiciye göre **sunucu tarafında süzülüyor**, ayrıntı tüm sürümleri döndürüyor, kurulum arka uçta yeniden doğrulanıyor.
- **Alt çubukta “Minecraft 26.4 hazır”:** başlatma hedefi, seçili profilden bağımsız bir “Vanilla sürüm” durumundan okunuyordu (görsel tutarsızlık; gerçek başlatma zaten profil kimliğiyle yapılıyordu). Hedef artık tek kaynaktan (seçili profil) çözülüyor; alt çubuk, ana sayfa, sunucular ve profil kartları aynı hedefi gösterir/başlatır. “Hazır” yalnızca sürüm dosyaları gerçekten varsa gösterilir.
- **Markdown:** bağlantılar ve görseller ham metin görünüyordu → güvenli, tam Markdown (bağlantı, görsel, bağlantılı görsel, başlık, liste, tablo, kod). Önizleme yalnızca blok sınırında kesilir. Lisans: boş `name` alanında `id` kullanılıyor.
- **Yatay kaydırma çubuğu:** grid/flex çocuklarının `min-width:0` taşımaması ve sabit genişlikli arama alanı satırın içeriğe sığmamasına yol açıyordu; kategori sütunu kaldırıldı, tüm kart/satırlar `min-width:0` ve satır kırpma ile düzenlendi (yalnızca `overflow` gizlenmedi).
- **Profil ve sunucu kartlarında taşan/kesilen düğmeler:** yeniden tasarlandı (OYNA belirgin, ikincil işlemler ⋯ menüsünde; sunucu kartı bilgi/eylem alanları ayrıldı).
- **Standart mavi/gri açılır menüler ve mavi metin seçimi:** tüm `<select>`/`confirm()` kullanımları TankClient bileşenleriyle değiştirildi; seçim rengi temaya uyarlandı, arayüz metinleri seçilemez, açıklamalar ve bilgi alanları kopyalanabilir.
- **Öne çıkan kart tutarsızlığı:** ortak `FeaturedCard` (sabit yükseklik, kesilmeyen etiket, görsel yoksa/yüklenemezse gradyan + büyük simge).

### Yeni
- TankClient bileşen sistemi: Select (aranabilir, sanallaştırılmış), Slider, RAM kontrolü, Checkbox/Toggle, Tooltip, bağlam/⋯ menüsü, Modal/onay penceresi, Sekmeler, İskelet/Spinner, Boş/Hata ekranları.
- Gelişmiş sürüm seçici (arama, tür süzgeçleri, favoriler, son kullanılanlar, kurulu/en güncel göstergesi, yükleyiciye uyumlu liste) ve yenilenen profil formu (simge, yükleyici sürümü, RAM/Java, özet).
- Mod ayrıntısı: Genel bakış / Sürümler (Uyumlu ↔ Tüm sürümler, süzgeçler, sayfalama, değişiklik notları) / Bağımlılıklar / Galeri / Notlar / Lisans; uyumsuz sürümler incelenir ama kurulamaz, uygun profil oluşturma veya uyumlu profile geçme önerilir.
- Mod Kütüphanesi: sekme başına bağımsız arama/filtre/kaydırma durumu, önbellekten anında sonuç + arka planda yenileme, yarış durumu koruması, kurulu/devre dışı işaretleri.
- Ayarlar: RAM (sistem belleği, önerilen aralık, risk uyarıları), Java algılama/doğrulama/öneri (asenkron), tanılama (bellek ve açılış süreleri).
- Sunucu kartları: ping, sürüm, oyuncu sayısı (yalnızca ölçülenler), 15 sn önbellek, kontrollü yenileme.

### Performans
- Modrinth yanıtları: eşzamanlı özdeş isteklerin birleştirilmesi, Retry-After’e uyan yeniden deneme, bayt bütçeli (6 MB) önbellek, büyük yanıtlar önbelleğe alınmaz.
- Çeviri artık arama sonucunu **bekletmiyor** (arka planda).
- Sayfalar tembel yükleniyor, sağ sütun verisi açılışı geciktirmeden ve önbellekli getiriliyor, uzun listelerde `content-visibility`, sanallaştırılmış açılır listeler.
- Açılış süresi ve bellek tanılaması (Ayarlar → Launcher).

### Güvenlik
- Yeni pencere/dış gezinme engeli, izin istekleri reddi, harici bağlantılarda yalnızca https + bilinmeyen alan adı için onay, Markdown görsellerinde alan adı izni.
