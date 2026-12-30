# Değişiklik günlüğü

## v0.2.1 — Startup, Profile Mod Management & Stability

### Hatalar ve temel nedenleri
- **Portable açılış 5–15 sn, tanılama 0,6–0,85 sn:** iki değer farklı şeyi ölçüyor. Portable sürüm bir kendi kendine açılan (NSIS) paket: her açılışta tüm uygulamayı geçici klasöre çıkarıyor ve Windows bu dosyaları tarıyor; güncelleme sonrası ilk açılışta yeni dosyalar için tarama daha uzun sürüyor. Tanılamanın ölçümü ise ancak Electron süreci başladıktan SONRA başlıyor. Artık portable sürümde çıkarma klasörünün oluşturulma zamanından “paketten çıkarma süresi” ve “başlatmadan kullanıma toplam süre” ölçülüyor ve Ayarlar → Launcher → Tanılama’da gösteriliyor (kurulum türüyle birlikte).
- **Derleme (TS2488):** `lib: ["ES2020","DOM"]` ayarı TypeScript 5.x’te NodeList’in yinelenebilir olduğunu söylemez. `ui.tsx` düzeltmesi (`Array.from`) korundu, `tsconfig` lib’ine `DOM.Iterable` eklendi ve bu tür kalıpları (DOM koleksiyonu yayma/for-of, ES2020’de olmayan API’ler) yakalayan statik test eklendi.
- **“Son güncellenenleri göster” yalnızca ana sayfada geçerliydi:** Mod Kütüphanesi sütunu ayarı yok sayıyordu. Artık iki sayfada da geçerli; kapalıysa sütun hiç oluşturulmuyor ve alan içeriğe dönüyor (Mod Kütüphanesi sütunundaki dolgu paneller — Hızlı erişim, söz — kaldırıldı).

### Yeni
- **Profile özel mod yönetim penceresi:** Kütüphane → profil → Modlar artık Kütüphane’den ayrılmadan açılır: arama (`/` ile odaklanır), süzgeçler (Etkin / Devre dışı / Güncelleme / Eksik bağımlılık / Yerel), sıralama, toplu seçim (etkinleştir / devre dışı / kaldır; bağımlılık uyarısı tek onayda), güncelleme kontrolü, tek mod güncelleme, ayrıntı + sürüm değiştirme (mevcut ayrıntı ekranı), mods klasörünü aç, mod listesini kopyala, “Mod ekle” (Mod Kütüphanesi’ne gider).
- **Portable:** açılış ekranı (BMP) ve yalnızca `tr`/`en-US` Electron dilleri (daha az dosya = daha hızlı çıkarma/tarama).
- **Dayanıklılık:** tek örnek kilidi (iki TankClient aynı veri dizinine yazamaz), sayfa başına hata sınırı (bir sayfa çökerse uygulama kapanmaz), sınırlı boyutlu yerel arayüz hata günlüğü (`logs/renderer.log`), tanılama ve öne çıkan dosyalarında atomik yazım.

### Denetim notları
- Bellek: dinleyici/zamanlayıcı/önbellek denetiminde sızıntı bulunmadı (tüm olay dinleyicileri temizleniyor, önbellekler adet/bayt sınırlı). Sekme geçişlerindeki geçici artış normal çöp toplama davranışı olarak değerlendirildi; zorla bellek temizleme yapılmadı.

## v0.2.0 — Personalization & Advanced Mod Management

### Hatalar ve temel nedenleri
- **Üst çubuktaki koyu gri yatay şerit:** `.sp`, üst çubukta esnek boşluk bırakan bir aralayıcıdır; v0.1.7'de sunucu kartı “pill” stilleri de aynı `.sp` sınıfını kapsamsız tanımladığı için aralayıcı gri bir kapsüle dönüştü. Pill stilleri artık yalnızca `.sst` içinde.
- **Öne çıkan mod görsellerinin gecikmesi:** liste her açılışta ağdan (Modrinth araması) geliyordu ve görseller sonra iniyordu. Liste ve görseller diske kaydedilir; açılışta önce kayıtlı kopya, sonra arka planda güncel veri gösterilir (görsel önbelleği: yalnızca Modrinth CDN, imza doğrulamalı, en çok 150 dosya / 40 MB, 7 gün taze / 30 gün sınır).
- **Java uyarısı:** alt çubukta uzun metin yerine kısa rozet (“Java seçilmedi” vb.), ayrıntı ipucunda; Java ayarları düğmesi ayrı.
- **Kurulu sürümler filtresinde tekrar eden mesaj:** boşken tek mesaj.
- **Güncelleme sonrası ilk açılış:** tanılamada ayrı tür (“Güncelleme sonrası ilk açılış”); süreç oluşturulduktan sonra geçen süre de kaydedilir. İşletim sistemi/antivirüs gecikmesi (süreç başlamadan önce) ölçülemez ve bu açıkça belirtilir.

### Yeni
- **Ana sayfa kişiselleştirme:** Ayarlar → Görünüm → “Ana sayfa düzeni”: Duyurular ve Son güncellenenler bağımsız aç/kapa (varsayılan açık; eski ayar dosyaları kendiliğinden açık sayılır). İkisi de kapalıysa sağ sütun hiç oluşturulmaz, içerik tam genişlik kullanır; kapalı paneller için istek yapılmaz.
- **Profil kütüphanesinden mod ayrıntıları:** Kurulu listesinde mod adına/görseline tıklayınca (veya Mod Kütüphanesi'nde kurulu bir modu açınca) mevcut ayrıntı ekranı “yönetim” moduna geçer: kurulu sürüm, durum, uyumluluk, dosya boyutu, etkinleştir/devre dışı/kaldır, güncelleme kontrolü, sürüme geç. Yerel/tanımlanamayan modlar için ayrı, yalnızca doğrulanabilir bilgi gösteren panel.
- **Güvenli güncelleme ve sürüm değiştirme:** önce indirilip doğrulanır, eksik zorunlu bağımlılıklar kurulur, eski dosya kenara alınır, yenisi yerine konur; her hatada geri alınır. Kararlı kullanıcıya beta/alpha önerilmez; yalnızca profille uyumlu ve daha yeni tarihli sürümler önerilir; durumlar (güncel / güncelleme var / bulunamadı / doğrulanamadı / kontrol başarısız) ayrıdır. Daha eski uyumlu sürüme geçiş desteklenir. Oyun o profil için çalışırken/hazırlanırken değişiklik engellenir.
- **Bağımlılık yönetimi:** bağımlılık sekmesi (kurulu/eksik/devre dışı/uyumsuz), “bu moda bağımlı modlar”, listede “Eksik bağımlılık” rozeti; v0.1.9 öncesi kayıtların bağımlılık bilgisi Modrinth'ten doğrulanarak bir kez tamamlanır (alınamazsa “bilinmiyor”).
- Toplu güncelleme kontrolü tek mod kontrolüyle aynı kuralları kullanır.

### Kapsam dışı (bilerek)
Otomatik/toplu mod güncelleme, açılış animasyonu, Aşama 3/4, agresif bellek optimizasyonu.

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
- `npm test`: 25 test dosyası, 164 kontrol (Node 22.6+).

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
