/**
 * Vuno Vision - Windows 11/12 System Integration & Toolbar Customization Modal Dialog
 * 1. Alt Araç Çubuğu (Filmstrip / HUD) & Üst Bilgi Çubuğu (Titlebar) Kısayolları Kişiselleştirme
 * 2. Windows Context Menu ("Vuno Vision ile Aç")
 * 3. Varsayılan Resim Görüntüleyici Kaydı
 * 4. Sistem Kısayolları Kılavuzu
 */

export const TOOLBAR_ITEMS = [
  { 
    id: 'hud-snip', 
    targetIds: ['hud-snip'], 
    icon: '🎥', 
    svg: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/>',
    name: 'Ekran Kes - Kaydet', 
    desc: 'Bölgesel alıntı ve video kaydı',
    defaultHud: false,
    defaultTop: true
  },
  { 
    id: 'hud-pin', 
    targetIds: ['hud-pin'], 
    icon: '📌', 
    svg: '<line x1="12" y1="17" x2="12" y2="22" stroke-width="2" stroke-linecap="round"/><path d="M5 17h14l-2-6V5a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v6l-2 6z" stroke-width="2"/>',
    name: 'İğnele (PiP)', 
    desc: 'Masaüstüne sabitleme',
    defaultHud: false,
    defaultTop: true
  },
  { 
    id: 'hud-compress', 
    targetIds: ['hud-compress'], 
    icon: '⚡', 
    svg: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke-width="2"/>',
    name: 'Sıkıştır', 
    desc: 'Boyut optimize et',
    defaultHud: false,
    defaultTop: true
  },
  { 
    id: 'hud-cutout', 
    targetIds: ['hud-cutout'], 
    icon: '✂', 
    svg: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/>',
    name: 'Konu Ayıkla', 
    desc: 'Arka planı temizle',
    defaultHud: false,
    defaultTop: true
  },
  { 
    id: 'hud-crop', 
    targetIds: ['hud-crop'], 
    icon: '✂️', 
    svg: '<path d="M6 2v14a2 2 0 0 0 2 2h14"></path><path d="M18 22V8a2 2 0 0 0-2-2H2"></path>',
    name: 'Kırp & Düzelt', 
    desc: 'Kırpma ve açı düzeltme',
    defaultHud: true,
    defaultTop: false
  },
  { 
    id: 'hud-eraser', 
    targetIds: ['hud-magic-eraser'], 
    icon: '🪄', 
    svg: '<path d="M7.5 5.6L5 7l1.4-2.5L5 2l2.5 1.4L10 2 8.6 4.5 10 7 7.5 5.6z" fill="currentColor"/><path d="M19 14.5L16.5 16l1.4-2.5L16.5 11l2.5 1.4L21.5 11 20.1 13.5 21.5 16 19 14.5z" fill="currentColor"/><line x1="2" y1="22" x2="15.5" y2="8.5" stroke="currentColor" stroke-width="2"/>',
    name: 'Akıllı Silgi', 
    desc: 'Yapay zeka nesne kaldırma',
    defaultHud: true,
    defaultTop: false
  },
  { 
    id: 'hud-save', 
    targetIds: ['hud-save'], 
    icon: '💾', 
    svg: '<path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
    name: 'Farklı Kaydet', 
    desc: 'Dışa aktarma ve dosya kaydetme',
    defaultHud: true,
    defaultTop: false
  },
  { 
    id: 'hud-smart-gallery', 
    targetIds: ['hud-smart-gallery'], 
    icon: '⊞', 
    svg: '<rect x="4" y="4" width="7" height="7" rx="1.5"></rect><rect x="13" y="4" width="7" height="7" rx="1.5"></rect><rect x="4" y="13" width="7" height="7" rx="1.5"></rect><path d="M16.5 13v7m-3.5-3.5h7"></path>',
    name: 'Akıllı Galeri', 
    desc: 'Benzer kareler ve en iyi anlar',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-batch', 
    targetIds: ['hud-batch-convert'], 
    icon: '🗔', 
    svg: '<rect x="3" y="3" width="13" height="13" rx="2"></rect><path d="M7 17h11a2 2 0 0 0 2-2V7"></path><polyline points="13 7 16 10 13 13"></polyline>',
    name: 'Toplu Dönüştür', 
    desc: 'Çoklu format ve boyut dönüştürücü',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-ocr', 
    targetIds: ['hud-ocr'], 
    icon: '🔤', 
    svg: '<path d="M4 7V4h16v3"></path><line x1="12" y1="4" x2="12" y2="20"></line><line x1="9" y1="20" x2="15" y2="20"></line>',
    name: 'Canlı OCR', 
    desc: 'Resimdeki metinleri seç ve kopyala',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-slideshow', 
    targetIds: ['hud-slideshow'], 
    icon: '▷', 
    svg: '<polygon points="5 3 19 12 5 21 5 3"/><line x1="19" y1="5" x2="19" y2="19"/>',
    name: 'Slayt Gösterisi', 
    desc: 'Tam ekran slayt sunumu (F5)',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-upload', 
    targetIds: ['hud-upload'], 
    icon: '☁', 
    svg: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><polyline points="12 12 12 16"/><polyline points="9 13 12 10 15 13"/>',
    name: 'Hızlı Yükle', 
    desc: 'Buluta yükleyip link al',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-color-picker', 
    targetIds: ['hud-color-picker'], 
    icon: '🎨', 
    svg: '<path d="M14.5 4.5l5 5"></path><path d="M19 9.5L14.5 5 7 12.5v4h4L19 9.5z"></path>',
    name: 'Renk Seçici', 
    desc: 'Görsel üzerinden piksel rengi al',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-info', 
    targetIds: ['hud-info'], 
    icon: 'ⓘ', 
    svg: '<circle cx="12" cy="12" r="9"></circle><line x1="12" y1="11" x2="12" y2="16"></line><circle cx="12" cy="8" r="0.8" fill="currentColor"></circle>',
    name: 'Görsel Bilgisi', 
    desc: 'EXIF, boyut, renk derinliği ve konum',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-nav', 
    targetIds: ['hud-prev', 'hud-next'], 
    icon: '◀ ▶', 
    name: 'Önceki / Sonraki', 
    desc: 'Görseller arası gezinme',
    defaultHud: true,
    defaultTop: false,
    canBeTop: false
  },
  { 
    id: 'hud-zoom', 
    targetIds: ['hud-zoom-out', 'hud-zoom-level', 'hud-zoom-in'], 
    icon: '🔍', 
    name: 'Yakınlaştırma', 
    desc: 'Büyüt, küçült ve % göstergesi',
    defaultHud: true,
    defaultTop: false,
    canBeTop: false
  },
  { 
    id: 'hud-fit', 
    targetIds: ['hud-fit', 'hud-actual'], 
    icon: '⛶', 
    name: 'Sığdır & %100', 
    desc: 'Pencereye sığdırma ve gerçek boyut',
    defaultHud: true,
    defaultTop: false,
    canBeTop: false
  },
  { 
    id: 'hud-filmstrip', 
    targetIds: ['hud-filmstrip-toggle'], 
    icon: '🎞️', 
    name: 'Filmstrip Şeridi', 
    desc: 'Önizleme şeridi aç/kapat (T)',
    defaultHud: true,
    defaultTop: false,
    canBeTop: false
  },
  { 
    id: 'hud-rotate-r', 
    targetIds: ['hud-rotate-right'], 
    icon: '⟳', 
    svg: '<path d="M20 12a8 8 0 1 0-8 8 8 8 0 0 0 5.66-2.34"></path><polyline points="20 6 20 12 14 12"></polyline>',
    name: 'Sağa Döndür', 
    desc: 'Görseli 90° sağa döndür (R)',
    defaultHud: true,
    defaultTop: false
  },
  { 
    id: 'hud-rotate-l', 
    targetIds: ['hud-rotate-left'], 
    icon: '⟲', 
    svg: '<path d="M4 12a8 8 0 1 1 8 8 8 8 0 0 1-5.66-2.34"></path><polyline points="4 6 4 12 10 12"></polyline>',
    name: 'Sola Döndür', 
    desc: 'Görseli 90° sola döndür (Shift+R)',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-flip', 
    targetIds: ['hud-flip-h', 'hud-flip-v'], 
    icon: '⇋ ⇅', 
    svg: '<line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2 2"></line><polyline points="7 8 3 12 7 16"></polyline><polyline points="17 8 21 12 17 16"></polyline>',
    name: 'Ayna / Yansıt', 
    desc: 'Yatay ve dikey çevir (F)',
    defaultHud: false,
    defaultTop: false
  },
  { 
    id: 'hud-history', 
    targetIds: ['hud-undo', 'hud-redo', 'hud-reset'], 
    icon: '↩ ↪', 
    name: 'Geçmiş & Sıfırla', 
    desc: 'Geri al, yinele ve sıfırla',
    defaultHud: true,
    defaultTop: false,
    canBeTop: false
  }
];

export function getToolbarSettings() {
  try {
    const raw = localStorage.getItem('vuno_toolbar_settings_v2');
    if (raw) return JSON.parse(raw);
  } catch (_) {}

  const hud = {};
  const top = {};
  for (const item of TOOLBAR_ITEMS) {
    hud[item.id] = item.defaultHud;
    top[item.id] = item.defaultTop;
  }
  return { hud, top };
}

export function saveToolbarSettings(settings) {
  try {
    localStorage.setItem('vuno_toolbar_settings_v2', JSON.stringify(settings));
  } catch (_) {}
}

export function updateHudDividers() {
  const hud = document.getElementById('floating-hud');
  if (!hud) return;
  const children = Array.from(hud.children);
  let lastWasDivider = true;

  for (const child of children) {
    if (child.classList.contains('hud-divider')) {
      if (lastWasDivider) {
        child.style.display = 'none';
      } else {
        child.style.display = '';
        lastWasDivider = true;
      }
    } else {
      if (child.style.display !== 'none') {
        lastWasDivider = false;
      }
    }
  }

  // Remove any trailing divider
  for (let i = children.length - 1; i >= 0; i--) {
    if (children[i].style.display !== 'none') {
      if (children[i].classList.contains('hud-divider')) {
        children[i].style.display = 'none';
      }
      break;
    }
  }
}

export function applyToolbarSettings(settings = null) {
  const current = settings || getToolbarSettings();
  const hudConf = current.hud || {};
  const topConf = current.top || {};

  // 1. Apply HUD visibility
  for (const item of TOOLBAR_ITEMS) {
    const isVisible = hudConf[item.id] !== undefined ? !!hudConf[item.id] : item.defaultHud;
    for (const targetId of item.targetIds) {
      const el = document.getElementById(targetId);
      if (el) el.style.display = isVisible ? '' : 'none';
    }
  }
  updateHudDividers();

  // 2. Render Titlebar Dynamic Shortcuts
  const topContainer = document.getElementById('titlebar-dynamic-shortcuts');
  if (topContainer) {
    topContainer.innerHTML = '';
    for (const item of TOOLBAR_ITEMS) {
      if (item.canBeTop === false) continue;
      const isTop = topConf[item.id] !== undefined ? !!topConf[item.id] : item.defaultTop;
      if (!isTop) continue;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'titlebar-quick-btn';
      btn.id = `btn-quick-${item.id}`;
      btn.title = item.name + (item.desc ? ` (${item.desc})` : '');
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${item.svg}</svg>
        <span>${item.name}</span>
      `;

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = item.targetIds[0];
        const targetBtn = document.getElementById(targetId);
        if (targetBtn) {
          targetBtn.click();
        }
      });

      topContainer.appendChild(btn);
    }
  }
}

export class WinIntegrationDialog {
  /**
   * @param {HTMLElement} container 
   * @param {object} api window.vunoAPI
   * @param {function} onToast (msg) => void
   */
  constructor(container, api, onToast) {
    this.container = container;
    this.api = api;
    this.onToast = onToast;
    this.isOpen = false;
    this.toolbarSettings = getToolbarSettings();
    this.pendingUpdate = false;

    this.renderDom();
    this.bindEvents();
    applyToolbarSettings(this.toolbarSettings);
  }

  renderDom() {
    this.container.innerHTML = `
      <div class="win-dialog-overlay" id="win-dialog-overlay" style="display: none;">
        <div class="win-dialog-card">
          <!-- Header -->
          <div class="win-dialog-header">
            <div class="win-dialog-title-group">
              <svg viewBox="0 0 24 24" class="win-logo-icon" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
              <div>
                <h2 class="win-dialog-title">Ayarlar & Kişiselleştirme</h2>
                <p class="win-dialog-subtitle">Araç çubukları, kısayollar ve sistem entegrasyonu</p>
              </div>
            </div>
            <button type="button" class="win-dialog-close" id="btn-close-win-dialog" title="Kapat (ESC)">&times;</button>
          </div>

          <!-- Body Cards -->
          <div class="win-dialog-body">
            <!-- Toolbar & Titlebar Customization Card -->
            <div class="win-feature-card win-toolbar-card">
              <div class="win-card-info" style="width: 100%;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 8px;">
                  <div class="win-card-title" style="margin-bottom: 0;">🎨 Araç Çubukları Kişiselleştirme (Alt HUD & Üst Başlık)</div>
                  <div style="display: flex; gap: 6px;">
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-essential">⭐ Sade</button>
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-all">🌟 Tümü</button>
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-reset">🔄 Varsayılan</button>
                  </div>
                </div>
                <div class="win-card-desc">
                  İstediğiniz aracı <b>[⬇ Alt]</b> çubuğa ekleyebilir, <b>[⬆ Üst]</b> başlık çubuğuna taşıyabilir veya her ikisinden de kaldırabilirsiniz.
                </div>
                <div class="toolbar-custom-grid" id="toolbar-custom-grid"></div>
              </div>
            </div>

            <!-- Context Menu Integration Card -->
            <div class="win-feature-card">
              <div class="win-card-info">
                <div class="win-card-title">Windows Sağ Tık Menüsü ("Vuno Vision ile Aç")</div>
                <div class="win-card-desc">Windows Dosya Gezgini'nde herhangi bir görsele veya klasöre sağ tıkladığınızda Vuno Vision seçeneği eklenir. Yönetici izni gerektirmez.</div>
              </div>
              <div class="win-card-action">
                <button type="button" class="win-btn win-btn-primary" id="btn-toggle-context-menu">
                  <span id="txt-context-menu">Sağ Tık Menüsüne Ekle</span>
                </button>
              </div>
            </div>

            <!-- Default Viewer Card -->
            <div class="win-feature-card">
              <div class="win-card-info">
                <div class="win-card-title">Varsayılan Resim Görüntüleyici</div>
                <div class="win-card-desc">JPG, PNG, WebP, HEIC, RAW ve tüm formatları çift tıkladığınızda otomatik olarak Vuno Vision ile açmak için sistem kaydını tamamlar.</div>
              </div>
              <div class="win-card-action">
                <button type="button" class="win-btn win-btn-secondary" id="btn-make-default">
                  <span>Varsayılan Yap</span>
                </button>
              </div>
            </div>

            <!-- Startup Integration Card -->
            <div class="win-feature-card">
              <div class="win-card-info">
                <div class="win-card-title">🚀 Windows ile Otomatik Başlat (Sistem Tepsisi)</div>
                <div class="win-card-desc">Bilgisayarınız açıldığında Vuno Vision arka planda (saat yanında) sessizce başlar. Ekran kesme kısayol tuşları (PrtScn / Ctrl+Shift+S / INS) her zaman anında hazır olur.</div>
              </div>
              <div class="win-card-action">
                <button type="button" class="win-btn win-btn-secondary" id="btn-toggle-startup">
                  <span id="txt-startup">Kontrol Ediliyor...</span>
                </button>
              </div>
            </div>

            <!-- Update Card -->
            <div class="win-feature-card win-update-card">
              <div class="win-card-info" style="width: 100%;">
                <div class="win-card-title">🔄 Güncellemeler</div>
                <div class="win-card-desc" id="update-status-text">Mevcut sürüm okunuyor...</div>
                <div class="update-progress-track" id="update-progress-track" style="display: none;">
                  <div class="update-progress-bar" id="update-progress-bar"></div>
                </div>
                <div class="update-notes" id="update-notes" style="display: none;"></div>
              </div>
              <div class="win-card-action">
                <button type="button" class="win-btn win-btn-primary" id="btn-check-updates">
                  <span id="txt-check-updates">Güncellemeyi Kontrol Et</span>
                </button>
              </div>
            </div>

            <!-- Screen Snipping & Save Location Card -->
            <div class="win-feature-card win-snip-folder-card">
              <div class="win-card-info" style="width: 100%;">
                <div class="win-card-title">💾 Ekran Kırpma & Kayıt Konumu (Farklı Kaydet)</div>
                <div class="win-card-desc">
                  Ekran kesme aracında (Ctrl+Shift+S / INS) <b>"Farklı Kaydet"</b> butonuna tıklandığında veya ekran kayıtlarında varsayılan olarak açılacak hedef klasör.
                </div>
                
                <div class="snip-folder-row" style="display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap;">
                  <div class="snip-folder-pill" id="snip-folder-display" style="flex: 1; min-width: 220px; background: rgba(0,0,0,0.35); border: 1px solid rgba(255,255,255,0.12); border-radius: 8px; padding: 7px 12px; font-family: monospace; font-size: 12px; color: #93c5fd; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="Mevcut Kayıt Dizini">
                    Yükleniyor...
                  </div>
                  <button type="button" class="win-btn win-btn-secondary" id="btn-select-snip-folder" style="white-space: nowrap;">
                    <span>📁 Klasör Seç</span>
                  </button>
                  <button type="button" class="win-btn win-btn-ghost" id="btn-open-snip-folder" style="white-space: nowrap;" title="Klasörü Dosya Gezgini'nde Aç">
                    <span>📂 Aç</span>
                  </button>
                  <button type="button" class="win-btn win-btn-ghost" id="btn-reset-snip-folder" style="white-space: nowrap;" title="Varsayılan Vuno Screenshots klasörüne sıfırla">
                    <span>🔄 Sıfırla</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Snipping Tool & Clipboard Guide Card -->
            <div class="win-feature-card win-guide-card">
              <div class="win-card-info">
                <div class="win-card-title">✂️ Kısayol Tuşları Kılavuzu</div>
                <div class="win-shortcuts-grid">
                  <div class="shortcut-item">
                    <kbd>INS</kbd> veya <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> veya <kbd>PrtScn</kbd>
                    <span>Anında Ekran Kesme & MP4 Video Kaydetme Aracı</span>
                  </div>
                  <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>V</kbd>
                    <span>Panodaki Görseli Doğrudan Tuvale Yapıştır</span>
                  </div>
                  <div class="shortcut-item">
                    <kbd>Ctrl</kbd> + <kbd>C</kbd>
                    <span>Kırpılmış/Düzenlenmiş Görseli Panoya Kopyala</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- About, License & Privacy Card -->
            <div class="win-feature-card win-about-card">
              <div class="win-card-info" style="width: 100%;">
                <div class="win-card-title">📜 Hakkında, Lisans & Gizlilik</div>
                <div class="win-card-desc">
                  <b>Vuno Vision v1.0.2</b> • &copy; 2026 Vunera. Tüm hakları saklıdır.
                  <br>
                  Bu yazılım tescilli kapalı kaynak ve <b>tamamen ücretsiz (Freeware EULA)</b> olarak sunulmaktadır.
                  Görselleriniz hiçbir harici sunucuya iletilmez, %100 yerel cihazınızda işlenir.
                </div>
                <div style="display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap;">
                  <button type="button" class="win-btn win-btn-secondary" id="btn-open-privacy-web">
                    <span>🌐 Çevrimiçi Gizlilik & Lisans Sözleşmesi (EULA)</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Footer -->
          <div class="win-dialog-footer">
            <span class="win-footer-hint">Tüm ayarlar doğrudan kendi bilgisayarınızda yerel olarak çalışır</span>
            <button type="button" class="win-btn win-btn-ghost" id="btn-done-win-dialog">Tamam</button>
          </div>
        </div>
      </div>
    `;

    this.overlay = this.container.querySelector('#win-dialog-overlay');
    this.btnClose = this.container.querySelector('#btn-close-win-dialog');
    this.btnDone = this.container.querySelector('#btn-done-win-dialog');
    this.btnToggleContext = this.container.querySelector('#btn-toggle-context-menu');
    this.txtContext = this.container.querySelector('#txt-context-menu');
    this.btnMakeDefault = this.container.querySelector('#btn-make-default');
    this.btnCheckUpdates = this.container.querySelector('#btn-check-updates');
    this.txtCheckUpdates = this.container.querySelector('#txt-check-updates');
    this.updateStatusText = this.container.querySelector('#update-status-text');
    this.updateProgressTrack = this.container.querySelector('#update-progress-track');
    this.updateProgressBar = this.container.querySelector('#update-progress-bar');
    this.updateNotes = this.container.querySelector('#update-notes');
    this.toolbarGrid = this.container.querySelector('#toolbar-custom-grid');
    this.btnPresetEssential = this.container.querySelector('#btn-toolbar-preset-essential');
    this.btnPresetAll = this.container.querySelector('#btn-toolbar-preset-all');
    this.btnPresetReset = this.container.querySelector('#btn-toolbar-preset-reset');
    this.snipFolderDisplay = this.container.querySelector('#snip-folder-display');
    this.btnSelectSnipFolder = this.container.querySelector('#btn-select-snip-folder');
    this.btnOpenSnipFolder = this.container.querySelector('#btn-open-snip-folder');
    this.btnResetSnipFolder = this.container.querySelector('#btn-reset-snip-folder');
    this.btnToggleStartup = this.container.querySelector('#btn-toggle-startup');
    this.txtStartup = this.container.querySelector('#txt-startup');
  }

  async initSnipFolder() {
    let saved = localStorage.getItem('vuno_snip_save_folder');
    if (!saved && this.api && typeof this.api.getDefaultSnipFolder === 'function') {
      try {
        saved = await this.api.getDefaultSnipFolder();
        if (saved) localStorage.setItem('vuno_snip_save_folder', saved);
      } catch (_) {}
    }
    if (this.snipFolderDisplay) {
      this.snipFolderDisplay.textContent = saved || 'Belirtilmedi';
      this.snipFolderDisplay.title = saved || '';
    }
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());
    this.btnDone?.addEventListener('click', () => this.close());

    this.initSnipFolder();

    this.btnSelectSnipFolder?.addEventListener('click', async () => {
      const current = localStorage.getItem('vuno_snip_save_folder') || undefined;
      if (this.api && typeof this.api.selectExportFolder === 'function') {
        const folder = await this.api.selectExportFolder(current);
        if (folder) {
          localStorage.setItem('vuno_snip_save_folder', folder);
          if (this.snipFolderDisplay) {
            this.snipFolderDisplay.textContent = folder;
            this.snipFolderDisplay.title = folder;
          }
          this.onToast?.(`Ekran kırpma kayıt konumu güncellendi: ${folder}`);
        }
      }
    });

    this.btnOpenSnipFolder?.addEventListener('click', async () => {
      const folder = localStorage.getItem('vuno_snip_save_folder');
      if (folder && this.api && typeof this.api.openFolderInExplorer === 'function') {
        await this.api.openFolderInExplorer(folder);
      }
    });

    this.btnResetSnipFolder?.addEventListener('click', async () => {
      if (this.api && typeof this.api.getDefaultSnipFolder === 'function') {
        const def = await this.api.getDefaultSnipFolder();
        if (def) {
          localStorage.setItem('vuno_snip_save_folder', def);
          if (this.snipFolderDisplay) {
            this.snipFolderDisplay.textContent = def;
            this.snipFolderDisplay.title = def;
          }
          this.onToast?.('Ekran alıntısı kayıt konumu varsayılana sıfırlandı.');
        }
      }
    });

    this.overlay?.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    window.addEventListener('keydown', (e) => {
      if (this.isOpen && e.key === 'Escape') this.close();
    });

    // Populate toolbar chips with dual Alt / Üst toggle buttons
    if (this.toolbarGrid) {
      this.toolbarGrid.innerHTML = TOOLBAR_ITEMS.map(item => {
        const isHud = !!(this.toolbarSettings.hud && this.toolbarSettings.hud[item.id]);
        const isTop = !!(this.toolbarSettings.top && this.toolbarSettings.top[item.id]);
        return `
          <div class="toolbar-chip ${isHud || isTop ? 'has-active' : ''}" data-id="${item.id}">
            <span class="toolbar-chip-icon">${item.icon}</span>
            <div class="toolbar-chip-text">
              <span class="toolbar-chip-name">${item.name}</span>
              <span class="toolbar-chip-desc">${item.desc}</span>
            </div>
            <div class="toolbar-chip-switches">
              <button type="button" class="chip-loc-btn ${isHud ? 'active' : ''}" data-id="${item.id}" data-type="hud" title="Alt Çubukta (HUD) Göster">
                <span>⬇ Alt</span>
              </button>
              ${item.canBeTop !== false ? `
                <button type="button" class="chip-loc-btn ${isTop ? 'active' : ''}" data-id="${item.id}" data-type="top" title="Üst Çubukta (Kısayollar) Göster">
                  <span>⬆ Üst</span>
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      this.toolbarGrid.querySelectorAll('.chip-loc-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const id = btn.getAttribute('data-id');
          const type = btn.getAttribute('data-type'); // 'hud' or 'top'
          
          if (!this.toolbarSettings[type]) this.toolbarSettings[type] = {};
          this.toolbarSettings[type][id] = !this.toolbarSettings[type][id];
          btn.classList.toggle('active', this.toolbarSettings[type][id]);

          const chip = btn.closest('.toolbar-chip');
          if (chip) {
            const hasAny = (this.toolbarSettings.hud && this.toolbarSettings.hud[id]) || (this.toolbarSettings.top && this.toolbarSettings.top[id]);
            chip.classList.toggle('has-active', !!hasAny);
          }

          saveToolbarSettings(this.toolbarSettings);
          applyToolbarSettings(this.toolbarSettings);
        });
      });
    }

    // Presets
    this.btnPresetEssential?.addEventListener('click', () => {
      const hudEssentials = ['hud-nav', 'hud-zoom', 'hud-fit', 'hud-filmstrip', 'hud-rotate-r', 'hud-crop', 'hud-eraser', 'hud-history', 'hud-save'];
      const topEssentials = ['hud-snip', 'hud-pin'];
      this.toolbarSettings.hud = {};
      this.toolbarSettings.top = {};
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings.hud[item.id] = hudEssentials.includes(item.id);
        this.toolbarSettings.top[item.id] = topEssentials.includes(item.id);
      }
      this.syncToolbarUI();
      saveToolbarSettings(this.toolbarSettings);
      applyToolbarSettings(this.toolbarSettings);
      if (this.onToast) this.onToast('Sade / Temel araç çubuğu düzeni uygulandı');
    });

    this.btnPresetAll?.addEventListener('click', () => {
      this.toolbarSettings.hud = {};
      this.toolbarSettings.top = {};
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings.hud[item.id] = true;
        this.toolbarSettings.top[item.id] = item.canBeTop !== false;
      }
      this.syncToolbarUI();
      saveToolbarSettings(this.toolbarSettings);
      applyToolbarSettings(this.toolbarSettings);
      if (this.onToast) this.onToast('Tüm araçlar çubuklara eklendi');
    });

    this.btnPresetReset?.addEventListener('click', () => {
      this.toolbarSettings.hud = {};
      this.toolbarSettings.top = {};
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings.hud[item.id] = item.defaultHud;
        this.toolbarSettings.top[item.id] = item.defaultTop;
      }
      this.syncToolbarUI();
      saveToolbarSettings(this.toolbarSettings);
      applyToolbarSettings(this.toolbarSettings);
      if (this.onToast) this.onToast('Varsayılan araç çubuğu düzeni yüklendi');
    });

    this.btnToggleContext?.addEventListener('click', async () => {
      if (!this.api) return;
      const isReg = await this.api.isContextMenuRegistered();
      if (isReg) {
        await this.api.unregisterContextMenu();
        if (this.txtContext) this.txtContext.textContent = 'Sağ Tık Menüsüne Ekle';
        this.btnToggleContext.classList.remove('active');
        if (this.onToast) this.onToast('Windows sağ tık menüsünden kaldırıldı');
      } else {
        await this.api.registerContextMenu();
        if (this.txtContext) this.txtContext.textContent = 'Sağ Tık Menüsünden Kaldır';
        this.btnToggleContext.classList.add('active');
        if (this.onToast) this.onToast('Windows sağ tık menüsüne başarıyla eklendi!');
      }
    });

    this.btnMakeDefault?.addEventListener('click', async () => {
      if (!this.api) return;
      await this.api.registerDefaultViewer();
      if (this.onToast) this.onToast('Windows Varsayılan Uygulamalar açıldı');
    });

    this.btnToggleStartup?.addEventListener('click', async () => {
      if (!this.api || typeof this.api.setStartup !== 'function') return;
      const next = !this.isStartupEnabled;
      const enabled = await this.api.setStartup(next);
      this.isStartupEnabled = Boolean(enabled);
      if (this.txtStartup) this.txtStartup.textContent = this.isStartupEnabled ? '✓ Başlangıçta Aktif' : 'Devre Dışı (Aç)';
      this.btnToggleStartup.classList.toggle('active', this.isStartupEnabled);
      if (this.onToast) this.onToast(this.isStartupEnabled ? '🚀 Windows başlangıcında otomatik başlatma açıldı' : 'Windows başlangıcında otomatik başlatma kapatıldı');
    });

    this.btnCheckUpdates?.addEventListener('click', async () => {
      if (this.pendingUpdate) {
        await this.installUpdate();
      } else {
        await this.checkUpdates();
      }
    });

    this.btnOpenPrivacyWeb = this.container.querySelector('#btn-open-privacy-web');
    this.btnOpenPrivacyWeb?.addEventListener('click', () => {
      const url = 'https://www.vunera.info/vision/privacy';
      if (this.api && typeof this.api.openExternal === 'function') {
        this.api.openExternal(url);
      } else {
        window.open(url, '_blank');
      }
    });
  }

  async checkUpdates() {
    if (!this.api || typeof this.api.checkForUpdates !== 'function') return;
    this.btnCheckUpdates.disabled = true;
    this.txtCheckUpdates.textContent = 'Kontrol ediliyor...';
    this.updateProgressTrack.style.display = 'none';
    try {
      const res = await this.api.checkForUpdates();
      if (!res || res.success === false) {
        this.updateStatusText.textContent = `Kontrol edilemedi: ${res?.error || 'bilinmeyen hata'}`;
        this.txtCheckUpdates.textContent = 'Tekrar Dene';
        this.pendingUpdate = false;
        return;
      }
      if (res.updateAvailable) {
        this.updateStatusText.textContent = `Yeni sürüm mevcut: v${res.latestVersion} (mevcut: v${res.currentVersion})`;
        this.updateNotes.style.display = res.notes ? 'block' : 'none';
        this.updateNotes.textContent = res.notes || '';
        this.txtCheckUpdates.textContent = 'İndir ve Kur';
        this.pendingUpdate = true;
      } else {
        this.updateStatusText.textContent = `Güncel sürümdesiniz (v${res.currentVersion}).`;
        this.updateNotes.style.display = 'none';
        this.txtCheckUpdates.textContent = 'Güncellemeyi Kontrol Et';
        this.pendingUpdate = false;
        this.onToast?.('Uygulama güncel');
      }
    } catch (err) {
      this.updateStatusText.textContent = 'Kontrol edilemedi: ' + err.message;
      this.txtCheckUpdates.textContent = 'Tekrar Dene';
      this.pendingUpdate = false;
    } finally {
      this.btnCheckUpdates.disabled = false;
    }
  }

  async installUpdate() {
    if (!this.api || typeof this.api.downloadAndInstallUpdate !== 'function') return;
    this.btnCheckUpdates.disabled = true;
    this.txtCheckUpdates.textContent = 'İndiriliyor...';
    this.updateProgressTrack.style.display = 'block';
    this.updateProgressBar.style.width = '0%';

    const unsubscribe = this.api.onUpdateProgress?.((p) => {
      const percent = p?.percent || 0;
      this.updateProgressBar.style.width = percent + '%';
      this.updateStatusText.textContent = `Güncelleme indiriliyor... %${percent}`;
    });

    try {
      const res = await this.api.downloadAndInstallUpdate();
      if (res && res.success) {
        this.updateStatusText.textContent = `v${res.version} indirildi. Kurulum başlatıldı, uygulama yeniden başlayacak...`;
        this.txtCheckUpdates.textContent = 'Kuruluyor...';
      } else {
        this.updateStatusText.textContent = 'Güncelleme başarısız: ' + (res?.error || 'bilinmeyen hata');
        this.txtCheckUpdates.textContent = 'Tekrar Dene';
        this.btnCheckUpdates.disabled = false;
        this.updateProgressTrack.style.display = 'none';
      }
    } catch (err) {
      this.updateStatusText.textContent = 'Güncelleme başarısız: ' + err.message;
      this.txtCheckUpdates.textContent = 'Tekrar Dene';
      this.btnCheckUpdates.disabled = false;
      this.updateProgressTrack.style.display = 'none';
    } finally {
      if (unsubscribe) unsubscribe();
    }
  }

  syncToolbarUI() {
    if (!this.toolbarGrid) return;
    for (const item of TOOLBAR_ITEMS) {
      const isHud = !!(this.toolbarSettings.hud && this.toolbarSettings.hud[item.id]);
      const isTop = !!(this.toolbarSettings.top && this.toolbarSettings.top[item.id]);
      
      const chip = this.toolbarGrid.querySelector(`.toolbar-chip[data-id="${item.id}"]`);
      if (chip) {
        chip.classList.toggle('has-active', isHud || isTop);
        const hudBtn = chip.querySelector(`.chip-loc-btn[data-type="hud"]`);
        if (hudBtn) hudBtn.classList.toggle('active', isHud);
        const topBtn = chip.querySelector(`.chip-loc-btn[data-type="top"]`);
        if (topBtn) topBtn.classList.toggle('active', isTop);
      }
    }
  }

  async open() {
    this.isOpen = true;
    if (this.overlay) this.overlay.style.display = 'flex';

    this.toolbarSettings = getToolbarSettings();
    this.syncToolbarUI();
    await this.initSnipFolder();

    if (!this.pendingUpdate && this.updateStatusText && this.api && typeof this.api.getSystemInfo === 'function') {
      try {
        const info = await this.api.getSystemInfo();
        this.updateStatusText.textContent = `Mevcut sürüm: v${info.version}`;
      } catch (_) {}
    }

    if (this.api && typeof this.api.isContextMenuRegistered === 'function') {
      const isReg = await this.api.isContextMenuRegistered();
      if (this.txtContext) {
        this.txtContext.textContent = isReg ? 'Sağ Tık Menüsünden Kaldır' : 'Sağ Tık Menüsüne Ekle';
      }
      if (this.btnToggleContext) {
        this.btnToggleContext.classList.toggle('active', isReg);
      }
    }

    if (this.api && typeof this.api.getStartup === 'function') {
      try {
        const isStartup = await this.api.getStartup();
        this.isStartupEnabled = Boolean(isStartup);
        if (this.txtStartup) this.txtStartup.textContent = this.isStartupEnabled ? '✓ Başlangıçta Aktif' : 'Devre Dışı (Aç)';
        if (this.btnToggleStartup) this.btnToggleStartup.classList.toggle('active', this.isStartupEnabled);
      } catch (_) {}
    }
  }

  close() {
    this.isOpen = false;
    if (this.overlay) this.overlay.style.display = 'none';
  }
}
