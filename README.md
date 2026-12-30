# TankClient

Modern, ücretsiz ve açık kaynak bir **Minecraft Java Edition** launcher'ı. Electron, React ve TypeScript ile yazıldı; siyah-antrasit-turuncu marka kimliğine sahip.

> TankClient resmî bir Minecraft ürünü değildir; Mojang Studios veya Microsoft ile bağlantısı yoktur. Minecraft, Mojang Studios'un tescilli markasıdır. Giriş yalnızca Minecraft Java Edition'a sahip Microsoft hesaplarıyla yapılır. Çevrimdışı hesaplar yalnızca böyle bir hesap bağlıyken eklenebilir ve kullanılabilir (kopya/korsan kullanım için değildir); çevrimdışı hesaplar yalnızca tek oyunculuda ve çevrimdışı moddaki sunucularda çalışır.

## Durum

TankClient; Vanilla, modlu (Fabric, Quilt, Forge, NeoForge) ve hazır mod paketiyle oynatan, bağımsız profiller yöneten bir Minecraft Java launcher'ıdır. Fabulously Optimized özel bir konumda değildir: diğer mod paketleri gibi Mod Kütüphanesi'nden kurulur.

| Alan | Durum |
|---|---|
| Minecraft sürümleri (Mojang manifestinden dinamik: kararlı, snapshot, ön sürüm, sürüm adayı, eski; tür süzgeci) | Yazıldı; sınıflandırma ve eski varlık düzeni test edildi, gerçek oyunla denenmedi |
| Yükleyiciler: Vanilla, Fabric, Quilt, Forge (1.13+), NeoForge (1.20.2+); yalnızca gerçekten desteklenen sürümler ve yükleyici sürümü seçimi | Yazıldı; sürüm listeleri ve seçim mantığı test edildi, Forge/NeoForge kurulumu gerçek kurulum programıyla denenmedi |
| Profiller (oluştur, düzenle: ad/RAM/Java/yükleyici sürümü, çoğalt, sil, dışa/içe aktar) | Yazıldı; dosya işlemleri gerçek dosya sistemiyle test edildi |
| Mod Kütüphanesi: Modrinth'ten mod, mod paketi, shader, kaynak paketi, veri paketi (arama, süzgeçler, sıralama, ayrıntı, tüm sürümler, değişiklik notu, bağımlılık, sürüm seçerek kurulum) | Yazıldı; sahte API ile test edildi, gerçek Modrinth ve arayüz denenmedi |
| Kurulu içerik yönetimi (mod etkinleştir/devre dışı/güncelle/kaldır, shader-kaynak-veri paketi kaldır/güncelle, paket güncelleme, paket modlarını tanıma, çakışma denetimi) | Yazıldı; sahte API ile test edildi |
| İçerik kaynakları mimarisi (Modrinth çalışır; CurseForge API anahtarı gerektirdiği için kullanılamaz olarak işaretli, sahte entegrasyon yok) | Yazıldı |
| Microsoft girişi, skin, çevrimdışı hesaplar (Microsoft sahipliği şartlı) | Giriş ve skin gerçek hesapla çalışıyor; çevrimdışı hesaplar denenmedi |
| Başlatma, indirme merkezi (yeniden denemeli indirme, iptal), Java yönetimi | Yazıldı; mantık gerçek yerel HTTP sunucusuyla test edildi |
| Ayarlar, Sunucular, Oyuncu sayfası, haberler, otomatik güncelleme (GitHub Releases), kurulumlu + portable EXE | Yazıldı / çalışıyor (güncelleme gerçek release ile denenmedi) |
| TankClient Core (oyun içi HUD, zoom, freelook, oyun içi menü) | Henüz yok (Aşama 4) |

## Geliştirme

Gereksinimler: Node.js 20+, Windows 10/11.

```bash
npm install
npm run dev              # Vite + Electron
npm run typecheck        # tip kontrolü
npm run build            # derleme
npm run dist             # release/ altında İKİ EXE: Setup + Portable
npm run dist:setup       # yalnızca kurulumlu
npm run dist:portable    # yalnızca portable
```

Çıktılar `release/` klasöründe:
- `TankClient-Setup-0.1.9.exe`: kurulum sihirbazı (konum seçimi, masaüstü ve Başlat menüsü kısayolu, Program Ekle/Kaldır'dan kaldırma). Yönetici izni gerektirmeden kullanıcı bazında kurulur.
- `TankClient-Portable-0.1.9.exe`: kurulum gerektirmez.

## Oyun dosyaları

OYNA, seçilen sürümü `minecraft` klasörüne (portable: `TankClient-Data\minecraft`) indirir. Java'yı Mojang'ın resmî çalışma ortamından otomatik indirir (şimdilik yalnızca 64-bit Windows). Oyun günlükleri `logs` klasörüne yazılır; erişim belirteci günlüğe yazılmaz. Microsoft girişi yapılmadan oyun başlatılmaz; offline mod yoktur.

## Veri nerede tutulur?

| Sürüm | Konum |
|---|---|
| Portable | EXE'nin yanındaki `TankClient-Data` klasörü |
| Kurulumlu | `%APPDATA%\TankClient` |

Kaldırma işlemi kullanıcı verisini **silmez**. Portable'ı başka bilgisayara taşımak için EXE ile `TankClient-Data` klasörünü birlikte kopyala. Microsoft oturumu Windows hesabına bağlı şifrelendiği için (DPAPI) başka bilgisayarda açılamaz; uygulama bunu bildirir ve yeniden giriş istersin. EXE klasörü yazılamıyorsa (ör. salt okunur ortam) portable sürüm `%APPDATA%\TankClient` klasörüne düşer.

### Eski TANKmc verisi
İlk açılışta, `TankClient-Data` (veya `%APPDATA%\TankClient`) yoksa ve eski veri varsa **kopyalanır**:
- Portable: EXE'nin yanındaki `TANKmc-Data`. Yeni EXE'yi eskisiyle aynı klasöre koy; farklı klasördeyse `TANKmc-Data`'yı elle yanına kopyalayıp adını `TankClient-Data` yap.
- Kurulumlu/geliştirme: `%APPDATA%\TANKmc`.

Eski klasör hiçbir koşulda silinmez veya taşınmaz. Kopya önce geçici klasöre yapılır; yarım kalırsa sonraki açılışta yeniden denenir, başarısız olursa bir hata penceresi çıkar.

## Planlanan
Feather/Lunar/Badlion gibi istemcilerin ekstra özellikleri ve ayar sekmeleri (kapsam sonra belirlenecek).

## Otomatik güncelleme
1. Güncelleme deposu `electron/config.ts` içindeki `UPDATE_REPO` değeridir (şu an `CasTiaL06/tankmc`; herkese açık olmalı). Başka bir depo için değiştir veya `TANK_UPDATE_REPO` ortam değişkenini ver. Boşsa güncelleme kontrolü kapalıdır.
2. Yeni sürüm için `v0.2.0` gibi bir etiket gönder; iş akışı `TankClient-Setup-0.2.0.exe`, `TankClient-Portable-0.2.0.exe` ve `TankClient-SHA256.txt` dosyalarını release'e ekler.
3. Uygulama açılışta (Ayarlar → Launcher'dan kapatılabilir) ve elle kontrol eder; daha yüksek sürüm bulursa üstte bildirim çıkar. **Güncelle** indirmeyi başlatır (İndirmeler sayfasında izlenir), SHA-256 doğrulanır, **Yeniden başlat** ile kurulur: kurulumlu sürümde kurulum sihirbazı, portable sürümde yeni EXE (eskisinin yanına indirilir) açılır. Veri klasörün korunur.
4. Doğrulama özeti olmayan (eski) sürümler otomatik kurulmaz; sürüm sayfası bağlantısı gösterilir. Beta (pre-release) sürümler ayarda açıksa dahil edilir.

## Giriş sorun giderme
Giriş adımları `logs/auth.log` dosyasına yazılır (belirteç yazılmaz): portable sürümde `TankClient-Data\logs\auth.log`, kurulumlu sürümde `%APPDATA%\TankClient\logs\auth.log`. Sorun bildirirken bu dosyanın son satırlarını paylaş.

## Microsoft girişi için kurulum (ücretsiz)

1. [Azure Portal](https://portal.azure.com) → App registrations → New registration. Hesap türü: *Personal Microsoft accounts only*.
2. Authentication → *Allow public client flows* = Yes.
3. Application (client) ID değeri `electron/config.ts` içindedir (gizli değildir). Kendi kaydını kullanacaksan oraya yaz veya `TANK_CLIENT_ID` ortam değişkeniyle ver.
   Authentication → *Supported account types* kişisel Microsoft hesaplarını içermelidir.
4. Mojang, Minecraft servislerini yalnızca onaylı uygulamalara açıyor. https://aka.ms/AppRegReview formunu doldur; onaydan önce giriş 403 hatası verebilir.

Oturum, Windows DPAPI (Electron `safeStorage`) ile şifrelenerek saklanır; şifreleme kullanılamıyorsa diske yazılmaz.

## GitHub Actions

- `Build` (`.github/workflows/ci.yml`): `main`'e push, pull request veya elle çalıştırma (*Run workflow*). Windows'ta derler; iki ayrı artifact üretir: `TankClient-Setup` ve `TankClient-Portable` (14 gün saklanır).
- `Release` (`.github/workflows/release.yml`): `v*` etiketi gönderilince iki EXE'yi GitHub Releases'e ekler. EXE sürümü etiketten alınır (`v0.2.0` etiketi → `TankClient-Setup-0.2.0.exe`); `package.json` sürümüyle eşleşmesi gerekmez. Etiket `vX.Y.Z` biçiminde olmalı.

```bash
git tag v0.1.9
git push origin v0.1.9
```

Genel (public) repolarda Actions ücretsizdir; özel repolarda Windows dakikaları ücretsiz kotadan 2 kat hızlı düşer. `package-lock.json` yoksa iş akışı `npm install` kullanır; ilk `npm install` sonrası oluşan kilit dosyasını commit et.

## Yapı

```
electron/   ana süreç, preload, Microsoft kimlik doğrulama, veri klasörü
src/        React arayüzü (pages, components, lib, data)
build/      uygulama ikonu
.github/    derleme ve release iş akışları
```

## Lisans

[MIT](LICENSE). Üçüncü taraf modların ve dosyaların lisansları kendi sahiplerine aittir.

## v0.1.9 manuel test listesi (Windows)
1. **Sodium / Fabric API:** MC 1.21.4 Fabric profiliyle Mod Kütüphanesi → Sodium → “Kurulum”da uyumlu sürümler listelenmeli; “Sürümler” → “Tüm sürümler”de eski/uyumsuz sürümler incelenebilmeli ama kurulamamalı.
2. **Başlatma hedefi:** Kütüphane’de farklı profil seç → alt çubuk “profil adı · Minecraft X · yükleyici” göstermeli; Vanilla seçince “Vanilla”.
3. **Açılır menüler:** Ana sayfa, profil formu, mod sürümü, sıralama: gri/mavi yerel menü görünmemeli; ↑/↓/Enter/Esc çalışmalı; pencere kenarında menü taşmamalı.
4. **Yatay kaydırma:** Mod Kütüphanesi’ni pencereyi küçülterek (1000–1400 px, %100/%125/%150 Windows ölçeği) dene; alt kenarda turuncu kaydırma çizgisi olmamalı.
5. **Öne çıkan kart:** Modlar, Mod Paketleri, Shader’lar sekmelerinde kart yüksekliği ve “ÖNE ÇIKAN” etiketi aynı ve kesilmemiş olmalı.
6. **Markdown:** Sodium açıklaması → bağlantılar tıklanabilir (bilinmeyen siteler onay ister), görseller görünür.
7. **Profil kartları / sunucu kartları:** düğmeler kart içinde kalmalı; ⋯ menüsü ve sağ tık menüsü çalışmalı.
8. **Ayarlar → Java / Oyun:** Java listesi açılışı bloke etmeden dolmalı; RAM slider ve elle GB girişi; riskli değer uyarısı.
9. **Ayarlar → Launcher → Tanılama:** uygulamayı 3–5 kez kapat/aç; soğuk/sıcak açılış ortalamaları ve bellek değerlerini not et (v0.1.6’daki 149 MB ile karşılaştır).
10. **Yeniden başlatma sonrası:** profiller, modlar, sunucular, ayarlar korunmalı.

## v0.1.9 manuel testleri (Windows)
1. **Siyah ekran:** Görev Yöneticisi’nden uygulamayı sonlandır, tekrar aç (5 kez); ayrıca başka pencerenin arkasında açılmasını sağlayıp ilk kez öne getir.
2. **Mod Paketleri/Shader’lar:** sonuçlar yüklendikten sonra aktif sekmeye 5 kez tıkla; sonuçlar kalmalı.
3. **Sunucu ikonu:** bir sunucu ekle, ikon görününce uygulamayı kapat-aç; Sunucular’a girince ikon hemen görünmeli.
4. **AesirMC (uzun sürüm):** kartta ve ayrıntıda metin kesilmeden tooltip/tam metin; ayrıntıda sağ üst kapatma düğmesi.
5. **Sürüm seçici:** son kullanılandan ✕ ile çıkar, “Temizle”, “Kurulu” süzgeci, kullanılan sürümü kaldırmayı dene (engellenmeli), kullanılmayanı kaldır (dünyalar/profiller korunmalı).
6. **Java:** Ayarlar → Java’da otomatik yönetimi kapat ve Java seçme; başlat butonu devre dışı kalıp “Java ayarları” göstermeli.
7. **Tanılama:** Ayarlar → Launcher; 5 kez aç/kapat, açılış türü ve süreleri not et.
8. **Tooltip:** ⋯ üzerinde beklerken profil düzenlemeyi aç; ipucu kalmamalı.
9. **Bağımlılıklar:** Fabric API’ye bağlı iki mod kur, Fabric API’yi kaldırmayı/devre dışı bırakmayı dene (uyarı çıkmalı).

## Testler
`npm test` (Node 22.6+) tüm otomatik testleri çalıştırır; `npm test md` tek bir dosyayı seçer.

## v0.2.0 manuel test listesi (Windows) — yalnızca değişen özellikler ve kritik regresyonlar
1. **Üst çubuk:** arama kutusu ile bildirim simgesi arasında gri şerit olmamalı (ana sayfa, Kütüphane, Sunucular).
2. **Ana sayfa düzeni:** Ayarlar → Görünüm: Duyurular/Son güncellenenler 4 kombinasyonu; ikisi kapalıyken sağ sütun kalkmalı, içerik genişlemeli; yeniden başlatınca seçim korunmalı.
3. **Öne çıkanlar:** bir kez açıp uygulamayı kapat-aç; ana sayfada kartlar ve görseller hemen görünmeli; internet kapalıyken de kayıtlı kopya görünmeli.
4. **Kurulu mod ayrıntısı:** Kütüphane → profil → Mod yönetimi → Kurulu → mod adına tıkla: kurulu sürüm, durum, boyut; etkinleştir/devre dışı/kaldır; “Güncellemeyi kontrol et”.
5. **Güncelleme/sürüme geçiş:** eski bir mod sürümü kur, güncelle; devre dışıyken güncelle (devre dışı kalmalı); daha eski sürüme geç; interneti kesip dene (eski sürüm bozulmamalı).
6. **Bağımlılık:** Fabric API'ye bağlı bir modu kur; Fabric API'yi devre dışı bırakmayı/kaldırmayı dene (uyarı ve etkilenen modlar listelenmeli); “Eksik bağımlılık” rozeti; yerel (elle eklenmiş) bir JAR'ın panelinde güncelleme düğmesi olmamalı.
7. **Oyun çalışırken:** profili başlat, mod değişikliği yapmayı dene (engellenmeli).
8. **Java rozeti:** otomatik Java'yı kapatıp Java seçmeden alt çubuk: kısa kırmızı rozet, ipucunda ayrıntı.
9. **Sürüm seçici → Kurulu:** hiç sürüm yokken tek mesaj.
10. **Tanılama:** güncelleme sonrası ilk açılışta türü “Güncelleme sonrası ilk açılış” görünmeli.

`npm test` (Node 22.6+) tüm otomatik testleri çalıştırır.

## v0.2.1 manuel test listesi (Windows)
1. **Mod yönetimi penceresi:** Kütüphane → bir profilde “Mod yönetimi” (simge) → sayfa değişmeden pencere açılmalı; ara, süz, sırala, toplu seç, etkinleştir/devre dışı, güncelleme kontrolü, bir moda tıklayıp ayrıntı/sürüm değiştir; Esc ile kapat; “Mod ekle” Mod Kütüphanesi’ne gitmeli.
2. **Panel ayarları:** Ayarlar → Görünüm: “Son güncellenenleri göster”i kapat; hem ana sayfada hem Mod Kütüphanesi’nde sütun kalkmalı ve içerik genişlemeli.
3. **Açılış (Portable):** güncelleme sonrası ve normal açılışlar; Ayarlar → Launcher → Tanılama’da “Portable paketten çıkarma” ve “Başlatmadan kullanıma toplam” değerlerini kaydet; açılışta splash görünmeli. Mümkünse aynı sürümün Setup (kurulumlu) halini de dene ve toplam süreyi karşılaştır.
4. **Tek örnek:** uygulama açıkken ikinci kez başlat; yeni pencere açılmamalı, mevcut pencere öne gelmeli.
5. **Genel:** sekmeler arasında hızlı gezin; RAM’i Görev Yöneticisi’nden izle; uygulama normal çalışmalı.
`npm test` tüm otomatik testleri çalıştırır.
