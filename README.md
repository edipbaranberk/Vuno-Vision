# Vuno Vision 🖼️✨

Modern, akıcı ve yüksek performanslı yeni nesil Windows 11/12 Fluent / Mica estetiğine sahip profesyonel resim görüntüleyici ve düzenleyici.

![Vuno Vision](https://img.shields.io/badge/Vuno-Vision-6366f1?style=for-the-badge)
![Electron](https://img.shields.io/badge/Electron-33.2.0-47848F?style=for-the-badge&logo=electron)
![Vite](https://img.shields.io/badge/Vite-6.0.0-646CFF?style=for-the-badge&logo=vite)
![Node.js](https://img.shields.io/badge/Node.js-LTS-339933?style=for-the-badge&logo=nodedotjs)
![Platform](https://img.shields.io/badge/Platform-Windows-0078D6?style=for-the-badge&logo=windows)

---

## 🌟 Özellikler

- **Windows 11 / 12 Fluent Tasarım Dili**:
  - Şık Acrylic / Mica cam efektleri, modern tipografi ve ultra duyarlı arayüz
  - Tamamen özelleştirilmiş başlık çubuğu ve pencere kontrolleri
- **Yüksek Performanslı Görüntü İşleme**:
  - Smooth pan, zoom (fare tekerleği ve touchpad pinch desteği), 1:1 piksel ölçeği ve pencereye sığdırma
  - Büyük boyutlu ve ultra yüksek çözünürlüklü görsellerde bile takılmasız gezinme
  - Çok kanallı thumbnail ve akıllı önbellekleme (Preload Manager)
- **Geniş Format Desteği**:
  - PNG, JPG, JPEG, WEBP, GIF, SVG, BMP, ICO
  - WebWorker tabanlı asenkron **Apple HEIC / HEIF** desteği
- **Düzenleme ve İyileştirme Araçları**:
  - Döndürme (90° / 180° / 270°) ve Aynalama (Yatay / Dikey)
  - Kırpma (Crop) aracı (serbest seçim ve sabit oranlar)
  - Parlaklık, kontrast, doygunluk ve ton ayarlamaları
  - Geri Al / İleri Al (Undo / Redo) geçmiş yönetimi
- **Detaylı EXIF ve Renk Damlalığı (Color Picker)**:
  - Kamera, lens, çekim parametreleri, ISO, diyafram, konum ve dosya boyutu gibi kapsamlı EXIF verileri
  - Piksel seviyesinde renk damlalığı ve HEX/RGB kopyalama
- **Gelişmiş Dışa Aktarma (Export)**:
  - Format dönüştürme (PNG, JPEG, WEBP) ve kalite optimizasyonu
  - Çözünürlük ve boyut ölçekleme seçenekleri
- **Alt Şerit (Filmstrip)**:
  - Klasör içi görselleri önizleme, anında geçiş ve klavye kısayolları ile gezinme

---

## 🚀 Başlangıç

### Gereksinimler

- [Node.js](https://nodejs.org/) (v18 veya üzeri önerilir)
- `npm`

### Kurulum

Projeyi klonlayın ve bağımlılıkları yükleyin:

```bash
git clone https://github.com/edipbaranberk/Vuno-Vision.git
cd Vuno-Vision
npm install
```

### Geliştirici Modunda Çalıştırma

Vite ve Electron eşzamanlı olarak geliştirici modunda başlatılır:

```bash
npm run dev
```

### Testleri Çalıştırma

Kapsamlı test paketini çalıştırmak için:

```bash
npm test
```

### Dağıtım Paketi Oluşturma (Build)

Windows yükleyicisi (.exe) ve taşınabilir (portable) sürümü derlemek için:

```bash
# Kurulum paketi (NSIS) ve taşınabilir sürüm:
npm run dist

# Yalnızca taşınabilir sürüm:
npm run dist:portable
```

Derlenen çıktılar `release/` klasörüne aktarılacaktır.

---

## ⌨️ Klavye Kısayolları

| Kısayol | İşlev |
| :--- | :--- |
| `Sol / Sağ Ok` | Önceki / Sonraki görsele geç |
| `Ctrl + + / -` | Yakınlaştır / Uzaklaştır |
| `Ctrl + 0` | Görseli pencereye sığdır |
| `Ctrl + 1` | Orijinal boyut (%100) |
| `Ctrl + R` | Sağa döndür (90°) |
| `Ctrl + Z` / `Ctrl + Y` | Geri Al / İleri Al |
| `Ctrl + S` / `Ctrl + Shift + S` | Kaydet / Farklı Kaydet |
| `Ctrl + E` | Dışa aktarma penceresini aç |
| `I` | EXIF / Bilgi panelini aç/kapat |
| `F11` | Tam ekran moduna geç |

---

## 📄 Lisans & Kullanım Koşulları

Vuno Vision, tescilli (kapalı kaynak) ve son kullanıcılar için tamamen **Ücretsiz (Freeware)** bir masaüstü yazılımıdır. 
Yazılımın kaynak kodları, tasarımı ve fikri mülkiyet hakları münhasıran Vunera'ya aittir.

Detaylı kullanım koşulları, garanti reddi ve sorumluluk sınırlamaları için [`LICENSE`](LICENSE) ve üçüncü taraf kütüphanelerin lisans bildirimleri için [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) dosyalarına göz atabilirsiniz.

