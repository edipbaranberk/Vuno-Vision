const fs = require('fs');
const path = require('path');

const hostingDir = 'C:/Users/edipbaranberk/Desktop/Vunera_v49_Final/hosting';
const firebaseJsonPath = 'C:/Users/edipbaranberk/Desktop/Vunera_v49_Final/firebase.json';

// Create vision.html
const visionHtmlContent = `<!DOCTYPE html>
<html lang="tr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#07050A" />
    <meta name="color-scheme" content="dark" />

    <title>Vuno Vision | Görsel Görüntüleyici & Akıllı Galeri</title>
    <meta
      name="description"
      content="Donanım hızlandırmalı GPU motoru, HEIC/AVIF/WebP desteği, akıllı çift görsel tespiti ve hassas düzenleme araçlarıyla modern masaüstü görsel deneyimi."
    />
    <link rel="icon" href="/assets/app_icon_vision.png" type="image/png" />

    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap"
      rel="stylesheet"
    />

    <style>
      :root {
        color-scheme: dark;
        --bg: #07050A;
        --panel: rgba(18, 14, 28, 0.75);
        --panel-border: rgba(255, 255, 255, 0.08);
        --accent: #06b6d4;
        --accent-glow: rgba(6, 182, 212, 0.25);
        --purple: #8b5cf6;
        --text: #f8fafc;
        --text-muted: #94a3b8;
        --radius: 20px;
      }

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      body {
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
        background: var(--bg);
        color: var(--text);
        min-height: 100vh;
        overflow-x: hidden;
        line-height: 1.6;
      }

      /* Subtle ambient glows */
      .ambient-glow-1 {
        position: fixed;
        top: 15%;
        left: 50%;
        transform: translateX(-50%);
        width: 600px;
        height: 450px;
        background: radial-gradient(circle, rgba(6, 182, 212, 0.12) 0%, transparent 70%);
        filter: blur(120px);
        pointer-events: none;
        z-index: 0;
      }

      .ambient-glow-2 {
        position: fixed;
        bottom: 10%;
        right: 5%;
        width: 500px;
        height: 400px;
        background: radial-gradient(circle, rgba(139, 92, 246, 0.08) 0%, transparent 70%);
        filter: blur(120px);
        pointer-events: none;
        z-index: 0;
      }

      .content-wrapper {
        position: relative;
        z-index: 1;
        max-width: 1140px;
        margin: 0 auto;
        padding: 24px 20px 80px;
      }

      /* Minimal Header */
      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 0 32px;
      }

      .brand {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        text-decoration: none;
        color: var(--text);
      }

      .brand img {
        width: 38px;
        height: 38px;
        border-radius: 10px;
      }

      .brand-title {
        font-size: 1.25rem;
        font-weight: 800;
        letter-spacing: -0.02em;
      }

      .nav-links {
        display: flex;
        align-items: center;
        gap: 16px;
      }

      .nav-btn {
        padding: 8px 18px;
        border-radius: 9999px;
        font-size: 0.85rem;
        font-weight: 600;
        text-decoration: none;
        color: var(--text-muted);
        border: 1px solid var(--panel-border);
        background: rgba(255, 255, 255, 0.03);
        transition: all 0.2s ease;
      }

      .nav-btn:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.08);
      }

      /* Hero Section */
      .hero {
        text-align: center;
        padding: 40px 10px 48px;
        max-width: 800px;
        margin: 0 auto;
      }

      .hero-icon {
        width: 88px;
        height: 88px;
        border-radius: 22px;
        margin: 0 auto 24px;
        display: block;
        box-shadow: 0 16px 36px rgba(6, 182, 212, 0.25);
      }

      .eyebrow {
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        color: var(--accent);
        margin-bottom: 12px;
      }

      .hero h1 {
        font-size: clamp(2.4rem, 5vw, 3.8rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.15;
        margin-bottom: 20px;
      }

      .hero p {
        font-size: clamp(1rem, 2vw, 1.2rem);
        color: var(--text-muted);
        line-height: 1.6;
        margin-bottom: 32px;
      }

      /* Download Button */
      .btn-download {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        background: linear-gradient(135deg, rgba(6, 182, 212, 0.22), rgba(139, 92, 246, 0.22));
        border: 1px solid rgba(6, 182, 212, 0.45);
        color: #ffffff;
        padding: 14px 34px;
        border-radius: 9999px;
        font-size: 0.95rem;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        box-shadow: 0 10px 28px rgba(6, 182, 212, 0.15);
        transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .btn-download:hover {
        transform: translateY(-2px);
        border-color: #38bdf8;
        background: linear-gradient(135deg, rgba(6, 182, 212, 0.32), rgba(139, 92, 246, 0.32));
        box-shadow: 0 14px 36px rgba(6, 182, 212, 0.25);
      }

      .btn-download svg {
        width: 18px;
        height: 18px;
        fill: currentColor;
      }

      .download-meta {
        font-size: 0.78rem;
        color: rgba(255, 255, 255, 0.4);
        margin-top: 10px;
      }

      /* Screenshots Section */
      .section-title {
        text-align: center;
        margin-bottom: 32px;
      }

      .section-title h2 {
        font-size: 1.8rem;
        font-weight: 800;
        letter-spacing: -0.02em;
        margin-bottom: 8px;
      }

      .section-title p {
        font-size: 0.95rem;
        color: var(--text-muted);
      }

      /* Screenshot Switcher */
      .gallery-tabs {
        display: flex;
        justify-content: center;
        gap: 8px;
        margin-bottom: 24px;
      }

      .gallery-tab {
        padding: 9px 20px;
        border-radius: 9999px;
        font-size: 0.85rem;
        font-weight: 600;
        border: 1px solid var(--panel-border);
        background: rgba(255, 255, 255, 0.04);
        color: var(--text-muted);
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .gallery-tab.active {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.2);
      }

      .gallery-stage {
        background: var(--panel);
        border: 1px solid var(--panel-border);
        border-radius: 20px;
        overflow: hidden;
        backdrop-filter: blur(20px);
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.6);
        margin-bottom: 64px;
      }

      .stage-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 18px;
        border-bottom: 1px solid var(--panel-border);
        background: rgba(255, 255, 255, 0.02);
      }

      .dots {
        display: flex;
        gap: 6px;
      }

      .dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
      }
      .dot.red { background: #ef4444; }
      .dot.yellow { background: #f59e0b; }
      .dot.green { background: #10b981; }

      .stage-title {
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.8rem;
        color: var(--text-muted);
      }

      .stage-img-wrap {
        padding: 16px;
        background: rgba(0, 0, 0, 0.6);
      }

      .stage-img-wrap img {
        width: 100%;
        height: auto;
        display: block;
        border-radius: 12px;
      }

      .stage-caption {
        padding: 14px 20px;
        border-top: 1px solid var(--panel-border);
        font-size: 0.85rem;
        color: var(--text-muted);
        background: rgba(255, 255, 255, 0.02);
      }

      /* Features Grid */
      .features-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 20px;
        margin-bottom: 64px;
      }

      .feature-card {
        background: var(--panel);
        border: 1px solid var(--panel-border);
        border-radius: 18px;
        padding: 26px;
        backdrop-filter: blur(16px);
        transition: all 0.25s ease;
      }

      .feature-card:hover {
        border-color: rgba(6, 182, 212, 0.4);
        transform: translateY(-2px);
      }

      .feature-icon {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        background: rgba(6, 182, 212, 0.12);
        color: var(--accent);
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 18px;
      }

      .feature-icon svg {
        width: 22px;
        height: 22px;
      }

      .feature-card h3 {
        font-size: 1.1rem;
        font-weight: 700;
        margin-bottom: 8px;
      }

      .feature-card p {
        font-size: 0.88rem;
        color: var(--text-muted);
        line-height: 1.55;
      }

      /* Privacy Banner */
      .privacy-box {
        text-align: center;
        background: rgba(255, 255, 255, 0.02);
        border: 1px solid var(--panel-border);
        border-radius: 18px;
        padding: 28px 20px;
        max-width: 720px;
        margin: 0 auto 48px;
      }

      .privacy-box h3 {
        font-size: 1rem;
        font-weight: 700;
        margin-bottom: 6px;
        color: #34d399;
      }

      .privacy-box p {
        font-size: 0.85rem;
        color: var(--text-muted);
      }

      /* Footer */
      footer {
        text-align: center;
        padding-top: 24px;
        border-top: 1px solid var(--panel-border);
        font-size: 0.82rem;
        color: rgba(255, 255, 255, 0.35);
      }
    </style>
  </head>
  <body>
    <div class="ambient-glow-1"></div>
    <div class="ambient-glow-2"></div>

    <div class="content-wrapper">
      <header class="topbar">
        <a href="/" class="brand">
          <img src="/assets/app_icon_vision.png" alt="Vuno Vision" />
          <span class="brand-title">Vuno Vision</span>
        </a>
        <nav class="nav-links">
          <a href="https://vunera.info" class="nav-btn">Vunera Ana Sayfa</a>
          <a href="https://vunera.info/zenith" class="nav-btn">Paketler</a>
        </nav>
      </header>

      <main>
        <!-- Hero -->
        <section class="hero">
          <img src="/assets/app_icon_vision.png" alt="Vuno Vision" class="hero-icon" />
          <div class="eyebrow">Vunera Ekosistemi</div>
          <h1>Vuno Vision</h1>
          <p>
            Donanım hızlandırmalı GPU motoru, HEIC/AVIF/WebP desteği, akıllı çift görsel tespiti ve hassas düzenleme araçlarıyla modern masaüstü görsel deneyimi.
          </p>

          <div>
            <button type="button" class="btn-download" title="Vuno Vision Windows Kurulumu">
              <svg viewBox="0 0 24 24">
                <path d="M0 3.449L9.75 2.1v9.451H0m10.949-9.602L24 0v11.4H10.949M0 12.6h9.75v9.451L0 20.699M10.949 12.6H24V24l-12.901-1.85"/>
              </svg>
              <span>Windows için İndir</span>
            </button>
            <div class="download-meta">64-bit • Windows 10 & 11</div>
          </div>
        </section>

        <!-- Screenshots -->
        <section>
          <div class="section-title">
            <h2>Uygulamadan Görseller</h2>
            <p>Karmaşadan uzak, modern koyu stüdyo tonlarında tasarlanmış gerçek çalışma alanları.</p>
          </div>

          <div class="gallery-tabs">
            <button type="button" class="gallery-tab active" onclick="switchTab(0)">
              Düzenleme & Kırpma Masası
            </button>
            <button type="button" class="gallery-tab" onclick="switchTab(1)">
              Açılış & Format Merkezi
            </button>
          </div>

          <div class="gallery-stage">
            <div class="stage-bar">
              <div class="dots">
                <div class="dot red"></div>
                <div class="dot yellow"></div>
                <div class="dot green"></div>
              </div>
              <div class="stage-title" id="stage-title">Vuno Vision • Düzenleme & Kırpma Masası</div>
              <div style="font-size:0.75rem; color:#64748b;">v1.0</div>
            </div>
            <div class="stage-img-wrap">
              <img id="stage-img" src="/assets/vuno_vision_editor.png" alt="Vuno Vision Düzenleme Ekranı" />
            </div>
            <div class="stage-caption" id="stage-caption">
              16:9, 4:3, 1:1 veya serbest ızgaralı kırpma, ince açı ayarı (-45° ila +45°) ve alt filmstrip önizleme şeridi.
            </div>
          </div>
        </section>

        <!-- Features -->
        <section>
          <div class="section-title">
            <h2>Öne Çıkan Yetenekler</h2>
            <p>Gereksiz araç kalabalığından arındırılmış, doğrudan sonuca odaklanan güçlü ve sade mimari.</p>
          </div>

          <div class="features-grid">
            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              </div>
              <h3>Donanım Hızlandırmalı GPU Motoru</h3>
              <p>Canvas2D ve donanım hızlandırma ile devasa yüksek çözünürlüklü fotoğraflarda bile 60+ FPS pürüzsüz yakınlaştırma ve anlık kaydırma.</p>
            </div>

            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
              </div>
              <h3>Geniş Format Desteği</h3>
              <p>JPG, PNG, WEBP, BMP, GIF, SVG yanında ek paket istemeden Apple HEIC/HEIF ve modern AVIF dosyalarını anında açar.</p>
            </div>

            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
              </div>
              <h3>Smart Gallery: Çift Görsel Tespiti</h3>
              <p>SHA-256 kriptografik kontrolle birebir aynı kopyaları, algısal hash (pHash) ile benzer açıdaki kareleri tek tıkla tespit edip gruplar.</p>
            </div>

            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M6.13 1L6 16a2 2 0 0 0 2 2h15"/><path d="M1 6.13L16 6a2 2 0 0 1 2 2v15"/></svg>
              </div>
              <h3>Hassas Kırpma & Açı Düzeltme</h3>
              <p>1:1, 4:3, 3:2, 16:9 ve serbest oranlarda üçte bir kuralı ızgarasıyla akıllı kırpma, kayıpsız 90° döndürme ve ince açı dengesi.</p>
            </div>

            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>
              </div>
              <h3>EXIF Metadata & Renk Damlalığı</h3>
              <p>Kamera ISO, diyafram ve lens parametrelerini görüntüleyin; görsel üzerindeki herhangi bir noktanın HEX/RGB/HSL kodunu tek tıkla kopyalayın.</p>
            </div>

            <div class="feature-card">
              <div class="feature-icon">
                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <h3>%100 Yerel ve Güvenli</h3>
              <p>Fotoğraflarınız harici bulutlara aktarılmaz. Silinen dosyalar kalıcı olarak yok edilmez, Windows Geri Dönüşüm Kutusu'na güvenle taşınır.</p>
            </div>
          </div>
        </section>

        <!-- Privacy Box -->
        <div class="privacy-box">
          <h3>Tamamen Çevrimdışı ve Güvenli</h3>
          <p>Vuno Vision, fotoğraflarınızı hiçbir harici sunucuya veya buluta yüklemez. Tüm optimizasyon ve taramalar yerel cihazınızda çalışır.</p>
        </div>
      </main>

      <footer>
        <p>© 2026 Vunera. Tüm hakları saklıdır. • Vuno Vision</p>
      </footer>
    </div>

    <script>
      const slides = [
        {
          title: "Vuno Vision • Düzenleme & Kırpma Masası",
          img: "/assets/vuno_vision_editor.png",
          caption: "16:9, 4:3, 1:1 veya serbest ızgaralı kırpma, ince açı ayarı (-45° ila +45°) ve alt filmstrip önizleme şeridi."
        },
        {
          title: "Vuno Vision • Temiz Açılış & Format Merkezi",
          img: "/assets/vuno_vision_welcome.png",
          caption: "JPG, PNG, WEBP, BMP, GIF, SVG ve yeni nesil Apple HEIC formatlarını anında açmak için minimalist karşılama ekranı."
        }
      ];

      function switchTab(index) {
        document.querySelectorAll('.gallery-tab').forEach((tab, i) => {
          if (i === index) tab.classList.add('active');
          else tab.classList.remove('active');
        });
        document.getElementById('stage-title').textContent = slides[index].title;
        document.getElementById('stage-img').src = slides[index].img;
        document.getElementById('stage-caption').textContent = slides[index].caption;
      }
    </script>
  </body>
</html>
`;

fs.writeFileSync(path.join(hostingDir, 'vision.html'), visionHtmlContent, 'utf8');
console.log('1. Created Vunera_v49_Final/hosting/vision.html');

// 2. Update firebase.json rewrites in Vunera_v49_Final
try {
  const firebaseJson = JSON.parse(fs.readFileSync(firebaseJsonPath, 'utf8'));
  if (firebaseJson.hosting && Array.isArray(firebaseJson.hosting.rewrites)) {
    const hasVisionRewrite = firebaseJson.hosting.rewrites.some(r => r.source === '/vision' || r.source === '/vision/**');
    if (!hasVisionRewrite) {
      firebaseJson.hosting.rewrites.unshift(
        { source: "/vision/**", destination: "/vision.html" },
        { source: "/vision", destination: "/vision.html" }
      );
      fs.writeFileSync(firebaseJsonPath, JSON.stringify(firebaseJson, null, 2), 'utf8');
      console.log('2. Updated firebase.json with /vision rewrites');
    } else {
      console.log('2. firebase.json already has /vision rewrites');
    }
  }
} catch (err) {
  console.error('Error updating firebase.json:', err.message);
}

console.log('FIREBASE VISION SETUP COMPLETE!');
