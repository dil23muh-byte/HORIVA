# WearWatch — Telefon Saat Uygulaması (v1)

Capacitor ile paketlenmiş, gerçek bir Android uygulaması (normal bir uygulama — kilit ekranını/duvar kağıdını değiştirmez). Web arayüzü `www/` klasöründe, derlenebilir Android projesi `android/` klasöründe.

## v1'de neler var

**Ekran (ana özellik)**
- 6 hazır stil: **Glass**, **Black & White**, **Clay** (pastel/yumuşak kabartma), **Neon Retro** (parlayan dijital), **Aurora** (hareketli gradyan), **Paper Minimal** (düz/sade). Her biri font + renk + özel efekti tek dokunuşla uyguluyor.
- Font, boyut, gündüz/gece rengi, saatin ekrandaki konumu (sürükle-bırak) ayrı ayrı özelleştirilebiliyor.
- Tarih göster/gizle + format seçimi.
- **Widget ekle**: kendi resmini, pil yüzdesi (cihazdan/tarayıcıdan okunan gerçek değer) veya kısa bir not — hepsi ekranda bağımsız sürüklenebilir, silinebilir.
- **🔒 Tümünü sabitle**: açtığında saat dahil hiçbir widget'ın yeri değişmez; kapatana kadar sürükleme devre dışı kalır.
- Arka plan fotoğrafı (gündüz/gece ayrı ayrı) + konum izniyle **otomatik gün doğumu/batımı** hesaplama (her gün yeniden hesaplanır, mevsimlere göre kendiliğinden günceller).
- Tüm ikonlar özel çizilmiş SVG seti (emoji değil).

**Diğer ekranlar:** Kronometre, Hatırlatıcılar, Stiller (uygulama genel teması + kendi temanı).

## ⚠️ Yapamadığımız bir şey var: "yüklü uygulamaların widget'ı"

İstediğin "kullanıcının telefonuna yüklü diğer uygulamaların (ana ekran) widget'larını bu uygulamanın içine ekleyebilme" özelliği **bu sürümde yok ve bir web/WebView uygulamasıyla da yapılamaz.** Sebebi teknik: Android'de bir widget'ı (başka bir uygulamaya ait `AppWidgetProvider`) ekranına gömebilmek için `AppWidgetHost` adlı, tamamen native (Kotlin/Java) bir API kullanman gerekiyor — bu, bir web sayfasının (HTML/CSS/JS, Capacitor'ın sardığı WebView dahil) hiçbir şekilde erişemeyeceği bir sistem bileşeni. Bunu gerçekten istiyorsan bir sonraki adım bu ekranı tamamen native Kotlin'e taşımak olur (ciddi bir ek geliştirme, ayrı bir konuşma/çalışma gerektirir). Uygulama içinde bu yüzden o buton **devre dışı** duruyor ve üzerinde "native sürümde" notu var — seni yanıltmamak için kasten çalışmaz bıraktım.

Pil yüzdesi widget'ı ise bunun dışında: o, cihazın kendi pil bilgisini okuyor (başka bir uygulamanın widget'ı değil), o yüzden şu an çalışıyor.

## Klasör yapısı

```
wearwatch-project/
├── www/                  ← web arayüzü (index.html, css/, js/) — asıl geliştirme burada
├── android/               ← Capacitor'ın ürettiği gerçek Android/Gradle projesi
├── .github/workflows/     ← GitHub Actions: push'ta otomatik APK derler
├── capacitor.config.ts    ← uygulama adı/ID'si (com.wearwatch.app)
└── package.json
```

`node_modules/` klasörü **bilerek zip'e dahil edilmedi** (26 MB'lık, tamamen `npm ci` ile birebir yeniden üretilebilen bağımlılıklar). Hem GitHub Actions hem Termux adımları zaten ilk işlem olarak bunu kuruyor.

---

## Termux'tan depoyu GitHub'a yükleme

```bash
# Gerekli paketler
pkg update && pkg upgrade -y
pkg install git nodejs-lts openssh -y

# Git kimliğini bir kere ayarla
git config --global user.name "KULLANICI_ADIN"
git config --global user.email "mail@ornek.com"

# Bu zip'i telefonda bir klasöre aç, sonra o klasöre gir
cd ~/storage/downloads/wearwatch-project   # zip'i nereye çıkardıysan

# GitHub'da önce boş bir repo oluştur (github.com üzerinden, README'siz)
git init
git add .
git commit -m "WearWatch v1"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADIN/REPO_ADI.git
git push -u origin main
```

Push sırasında GitHub kullanıcı adı + **şifre yerine Personal Access Token** ister (GitHub artık şifreyle push'a izin vermiyor): GitHub → Settings → Developer settings → Personal access tokens → "Generate new token (classic)", `repo` yetkisiyle oluştur, şifre istendiğinde onu yapıştır.

## GitHub Actions otomatik APK üretimi

`main` dalına her push'ta `.github/workflows/build-apk.yml` devreye girer ve bir **debug APK** üretir (test için doğrudan kurulabilir; Play Store'a yüklenecek imzalı *release* APK ayrı bir adım, keystore gerektirir — istersen onu da ayrıca kurarız).

1. GitHub'da deponun **Actions** sekmesine git.
2. "Android APK derle" workflow'unun en son çalıştırmasını aç.
3. En altta **Artifacts** → `wearwatch-debug-apk` → indir, zip'i aç, içinden `app-debug.apk` çıkar.
4. APK'yı telefona aktar, "bilinmeyen kaynaklardan yükleme"ye izin ver, kur.

Workflow'u elle de tetikleyebilirsin: Actions → "Android APK derle" → **Run workflow**.

### Sık karşılaşılan hata: SDK/build-tools sürümü bulunamadı

`android/variables.gradle` içindeki `compileSdkVersion`/`targetSdkVersion` (şu an 36) ile workflow dosyasındaki `sdkmanager "platforms;android-XX" "build-tools;XX.0.0"` satırı **aynı sayıyı** göstermeli. Hata alırsan ikisini birden bir alt stabil sürüme (ör. 35) çek.

## Değişiklik yaptıktan sonra (Termux'tan)

```bash
cd wearwatch-project
# www/ içinde bir şey değiştirdiysen:
git add .
git commit -m "değişiklik açıklaması"
git push
```

Push otomatik olarak yeni bir APK derlemesi tetikler — Termux'ta Android SDK kurup kendi telefonunda derlemene gerek yok, ağır işi GitHub'ın sunucuları yapıyor.

## İleride eklenebilecekler

- Gerçek cihaz bildirimleri için `@capacitor/local-notifications` eklentisi (şu an tarayıcı bildirimi/alert fallback kullanılıyor).
- Daha hassas konum için `@capacitor/geolocation` eklentisi (şu an düz web `navigator.geolocation` kullanılıyor; manifest'e konum izinleri zaten eklendi).
- İmzalı release APK + Play Store yayını (ayrı bir keystore/imzalama adımı gerekir).
- Yüklü uygulamaların widget'larını gömme — yukarıda açıklandığı gibi, bu native bir yeniden yazım gerektiriyor.

## Lisans

Tum haklari saklidir. Bu projenin kaynak kodu, tasarimi ve varliklari izinsiz kopyalanamaz, degistirilemez, dagitilamaz veya satilamaz.
