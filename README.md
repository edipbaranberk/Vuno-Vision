<div align="center">

<img src="build/icon.png" alt="Vuno Vision" width="104" height="104" />

# Vuno Vision

**Yeni nesil Windows 11/12 resim görüntüleyici, yerel ONNX yapay zeka düzenleyici, akıllı ekran alıntısı (Snipper), OCR Live Text, RAW/HEIC çözücü ve C2PA doğrulayıcı — tamamen yerel, hızlı ve sıfır telemetri.**

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-F5C842?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=flat-square&logo=windows)](https://github.com/edipbaranberk/Vuno-Vision)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?style=flat-square&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![ONNX](https://img.shields.io/badge/Local%20AI-ONNX%20Runtime-22C55E?style=flat-square)](#yerel-yapay-zeka-ve-akıllı-araçlar)

</div>

---

## Genel Bakış

**Vuno Vision**, yalnızca klasördeki fotoğrafları açan sıradan bir görüntüleyici değil; yüksek çözünürlüklü görsellerde takılmasız akıcılık sunan, yerel ONNX yapay zeka araçlarıyla fotoğraf düzenleyen, ekran alıntılarını tek tıkla kaydedip ekrana sabitleyebilen bütünleşik bir Windows görsel çalışma ortamıdır.

- **Tamamen Yerel & Gizli:** Magic Eraser, OCR, QR okuma ve RAW/HEIC çözümleme doğrudan cihazında çalışır; görsellerin hiçbir sunucuya gönderilmez.
- **Fluent / Mica Tasarım:** Windows 11/12 estetiği, sade HUD, tek tıkla gizlenebilir filmstrip ve tam ekran sunum modu.
- **Tam Windows Entegrasyonu:** Varsayılan resim görüntüleyici kaydı, sağ tık menüsü, taşınabilir (Portable) ve kurulum (NSIS) paketleri.

---

## Öne Çıkan Özellikler

### Yüksek Performanslı Görüntüleme & Geniş Format Desteği
- **Akıcı Tuval & Preload Motoru:** Yumuşak pan/zoom (fare tekerleği ve touchpad pinch), 1:1 piksel ölçeği, pencereye sığdırma ve arka planda ön yüklemeli filmstrip.
- **RAW, Apple HEIC/HEIF & Hareketli Medya:** Kamera **RAW** çözücü, WebWorker tabanlı asenkron **HEIC/HEIF**, akıcı animasyonlu **GIF** oynatıcı ve **Live Photo** desteği; ayrıca PNG, JPG, WEBP, SVG, BMP, ICO.
- **Yan Yana Karşılaştırma & Akıllı Galeri:** İki görseli piksel bazında karşılaştır, favorileri yönet ve komut paletiyle (`Command Palette`) tüm araçlara anında ulaş.

### Yerel Yapay Zeka ve Akıllı Araçlar
- **Magic Eraser (Yerel ONNX):** İstenmeyen nesneleri buluta yüklemeden doğrudan cihazında sil ve önizle.
- **Live Text (OCR) & Belge Tarayıcı:** Fotoğrafların üzerindeki metinleri doğrudan seçip kopyala; belgeleri perspektif düzeltmesiyle tara.
- **QR Kod Okuyucu & Renk Damlalığı:** Görsellerdeki QR kodları otomatik çöz; piksel bazında HEX/RGB renk yakala.
- **EXIF & C2PA İçerik Kimlik Bilgileri:** Kamera/lens/ISO/diyafram EXIF verilerini ve C2PA kaynak/yapay zeka doğrulama kayıtlarını incele.

### Akıllı Ekran Alıntısı (Snipper) & Ekrana Sabitleme (Pin)
- **Tek Tıkla Kaydet & Farklı Kaydet:** Özelleştirilebilir varsayılan klasöre anında sessiz kayıt + üst başarı bildirimi.
- **Floating Pin:** Herhangi bir ekran alıntısını veya görseli her zaman üstte kalan şeffaf pencere olarak masaüstüne sabitle.
- **Hızlı Yükleme (Quick Upload):** Seçili ekran alıntısını tek tıkla paylaşılabilir bağlantıya dönüştür.

### Düzenleme, Toplu İşlem & Dışa Aktarma
- **Düzenleme Motoru:** Kırpma (serbest / sabit oran), döndürme, aynalama, parlaklık/kontrast/doygunluk/ton ayarları ve tam Geri Al / İleri Al geçmişi.
- **Kolaj, Sıkıştırıcı & Toplu İşlem:** Çoklu görsellerden kolaj oluştur, kalite kaybı olmadan boyut küçült ve toplu dönüştürme/yeniden boyutlandırma çalıştır.

---

## Klavye Kısayolları

| Kısayol | İşlev |
| :--- | :--- |
| **`Sol / Sağ Ok`** | Önceki / Sonraki görsele geç |
| **`Ctrl + + / -`** | Yakınlaştır / Uzaklaştır |
| **`Ctrl + 0` / `Ctrl + 1`** | Pencereye sığdır / Orijinal boyut (%100) |
| **`Ctrl + R`** | Sağa döndür (90°) |
| **`Ctrl + Z` / `Ctrl + Y`** | Geri Al / İleri Al |
| **`Ctrl + S` / `Ctrl + Shift + S`** | Kaydet / Farklı Kaydet |
| **`Ctrl + E`** | Dışa aktarma penceresini aç |
| **`I`** | EXIF / Bilgi panelini aç/kapat |
| **`F11`** | Tam ekran moduna geç |

---

## Geliştirme Kurulumu

### Gereksinimler
- **Node.js 20+** ve **npm**

```bash
git clone https://github.com/edipbaranberk/Vuno-Vision.git
cd Vuno-Vision
npm install
npm run dev
```

### Test ve Derleme

```bash
# Tüm birim, motor ve entegrasyon testleri (16+ paket + smoke test)
npm test

# Windows kurulum (NSIS) ve taşınabilir (Portable) paket
npm run dist

# Yalnızca taşınabilir sürüm
npm run dist:portable
```

---

## Proje Yapısı

```text
Vuno-Vision/
├── build/                      # Uygulama simgesi (icon.png / icon.ico) ve NSIS kurulum betiği
├── src/
│   ├── main/                   # Electron ana süreç (ai-pack, ocr-backend, raw-decoder, snipper, floating-pin, smart-gallery, export, windows-integration, updater)
│   ├── preload/                # Ana pencere, Snipper ve Floating Pin güvenli preload köprüleri
│   └── renderer/               # Vite + Vanilla JS arayüz (magic-eraser, live-text, document-scanner, comparison-view, collage, batch, compressor, content-credentials)
├── scripts/                    # Otomatik test ve paketleme betikleri
└── package.json
```

---

## Lisans

Bu proje **GNU General Public License v3.0 (GPL-3.0)** ile lisanslanmıştır. Ayrıntılar için [LICENSE](LICENSE) ve üçüncü taraf kütüphane bildirimleri için [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) dosyalarına bakabilirsin.
