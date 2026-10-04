/**
 * Vuno Vision - Windows 11/12 System Integration & Toolbar Customization Modal Dialog
 * 1. Alt Araç Çubuğu (Filmstrip / HUD) Kişiselleştirme & Araç Gizleme/Gösterme
 * 2. Windows Context Menu ("Vuno Vision ile Aç")
 * 3. Varsayılan Resim Görüntüleyici Kaydı
 * 4. Sistem Kısayolları Kılavuzu
 */

export const TOOLBAR_ITEMS = [
  { id: 'hud-nav', targetIds: ['hud-prev', 'hud-next'], icon: '◀ ▶', name: 'Önceki / Sonraki', desc: 'Görseller arası geçiş (← / →)', default: true },
  { id: 'hud-zoom', targetIds: ['hud-zoom-out', 'hud-zoom-level', 'hud-zoom-in'], icon: '🔍', name: 'Yakınlaştırma (+ / -)', desc: 'Uzaklaştır / % Değeri / Yakınlaştır', default: true },
  { id: 'hud-fit', targetIds: ['hud-fit', 'hud-actual'], icon: '⛶', name: 'Sığdır & %100', desc: 'Pencereye sığdırma ve gerçek boyut', default: true },
  { id: 'hud-filmstrip', targetIds: ['hud-filmstrip-toggle'], icon: '🎞️', name: 'Filmstrip Şeridi', desc: 'Küçük resim galerisi şeridi (T)', default: true },
  { id: 'hud-rotate-r', targetIds: ['hud-rotate-right'], icon: '⟳', name: 'Sağa Döndür', desc: 'Görseli 90° sağa döndür (R)', default: true },
  { id: 'hud-rotate-l', targetIds: ['hud-rotate-left'], icon: '⟲', name: 'Sola Döndür', desc: 'Görseli 90° sola döndür (Shift+R)', default: false },
  { id: 'hud-flip', targetIds: ['hud-flip-h', 'hud-flip-v'], icon: '⇋ ⇅', name: 'Ayna / Yansıt', desc: 'Yatay ve dikey çevirme (F)', default: false },
  { id: 'hud-crop', targetIds: ['hud-crop'], icon: '✂️', name: 'Kırp & Düzelt', desc: 'Kırpma ve eğiklik düzeltme (C)', default: true },
  { id: 'hud-eraser', targetIds: ['hud-magic-eraser'], icon: '🪄', name: 'Akıllı Silgi', desc: 'Yapay zeka nesne kaldırma (E)', default: true },
  { id: 'hud-cutout', targetIds: ['hud-cutout'], icon: '✂', name: 'Konuyu Ayıkla', desc: 'Arka planı otomatik temizle (K)', default: false },
  { id: 'hud-compress', targetIds: ['hud-compress'], icon: '⚡', name: 'Sıkıştır', desc: 'Boyut optimize et ve sıkıştır', default: false },
  { id: 'hud-pin', targetIds: ['hud-pin'], icon: '📌', name: 'İğnele (PiP)', desc: 'Masaüstünde kayan referans penceresi', default: false },
  { id: 'hud-inspect', targetIds: ['hud-color-picker', 'hud-info', 'hud-ocr'], icon: 'ⓘ', name: 'İnceleme & OCR', desc: 'Renk seçici, EXIF ve OCR metin okuyucu', default: false },
  { id: 'hud-history', targetIds: ['hud-undo', 'hud-redo', 'hud-reset'], icon: '↩ ↪', name: 'Geçmiş & Sıfırla', desc: 'Geri al, yinele ve orijinal haline dön', default: true },
  { id: 'hud-smart-gallery', targetIds: ['hud-smart-gallery'], icon: '⊞', name: 'Akıllı Galeri', desc: 'Benzer kareler ve en iyi anlar (G)', default: false },
  { id: 'hud-batch', targetIds: ['hud-batch-convert'], icon: '🗔', name: 'Toplu Dönüştür', desc: 'Çoklu format ve boyut dönüştürücü (B)', default: false },
  { id: 'hud-snip', targetIds: ['hud-snip'], icon: '🎥', name: 'Ekran Kesici', desc: 'Bölgesel alıntı ve ekran kaydı', default: false },
  { id: 'hud-slideshow', targetIds: ['hud-slideshow'], icon: '▷', name: 'Slayt Gösterisi', desc: 'Sinematik tam ekran slayt gösterisi (F5)', default: false },
  { id: 'hud-upload', targetIds: ['hud-upload'], icon: '☁', name: 'Hızlı Yükle', desc: 'Doğrudan buluta yükleyip link kopyala', default: false },
  { id: 'hud-save', targetIds: ['hud-save'], icon: '💾', name: 'Farklı Kaydet', desc: 'Dışa aktarma ve dosya kaydetme (Ctrl+S)', default: true }
];

export function getToolbarSettings() {
  try {
    const raw = localStorage.getItem('vuno_toolbar_settings');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  const defaults = {};
  for (const item of TOOLBAR_ITEMS) {
    defaults[item.id] = item.default;
  }
  return defaults;
}

export function saveToolbarSettings(settings) {
  try {
    localStorage.setItem('vuno_toolbar_settings', JSON.stringify(settings));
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

  // Remove any dangling trailing divider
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
  for (const item of TOOLBAR_ITEMS) {
    const isVisible = current[item.id] !== undefined ? current[item.id] : item.default;
    for (const targetId of item.targetIds) {
      const el = document.getElementById(targetId);
      if (el) el.style.display = isVisible ? '' : 'none';
    }
  }
  updateHudDividers();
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
                <p class="win-dialog-subtitle">Alt araç çubuğu butonları, varsayılan uygulama ve sistem entegrasyonu</p>
              </div>
            </div>
            <button type="button" class="win-dialog-close" id="btn-close-win-dialog" title="Kapat (ESC)">&times;</button>
          </div>

          <!-- Body Cards -->
          <div class="win-dialog-body">
            <!-- Toolbar Customization Card -->
            <div class="win-feature-card win-toolbar-card">
              <div class="win-card-info" style="width: 100%;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; flex-wrap: wrap; gap: 8px;">
                  <div class="win-card-title" style="margin-bottom: 0;">🎨 Alt Araç Çubuğu (Filmstrip / HUD) Kişiselleştirme</div>
                  <div style="display: flex; gap: 6px;">
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-essential">⭐ Sade (Temel)</button>
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-all">🌟 Tümü</button>
                    <button type="button" class="win-preset-btn" id="btn-toolbar-preset-reset">🔄 Sıfırla</button>
                  </div>
                </div>
                <div class="win-card-desc">
                  Alt çubuktaki kalabalığı önlemek için dilediğiniz araçları gizleyebilir veya gösterebilirsiniz. Değişiklikler anında uygulanır.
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
    this.toolbarGrid = this.container.querySelector('#toolbar-custom-grid');
    this.btnPresetEssential = this.container.querySelector('#btn-toolbar-preset-essential');
    this.btnPresetAll = this.container.querySelector('#btn-toolbar-preset-all');
    this.btnPresetReset = this.container.querySelector('#btn-toolbar-preset-reset');
  }

  bindEvents() {
    this.btnClose?.addEventListener('click', () => this.close());
    this.btnDone?.addEventListener('click', () => this.close());

    this.overlay?.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.close();
    });

    window.addEventListener('keydown', (e) => {
      if (this.isOpen && e.key === 'Escape') this.close();
    });

    // Populate toolbar chips
    if (this.toolbarGrid) {
      this.toolbarGrid.innerHTML = TOOLBAR_ITEMS.map(item => `
        <label class="toolbar-chip ${this.toolbarSettings[item.id] ? 'active' : ''}" data-id="${item.id}">
          <input type="checkbox" id="chk-${item.id}" ${this.toolbarSettings[item.id] ? 'checked' : ''} />
          <span class="toolbar-chip-icon">${item.icon}</span>
          <div class="toolbar-chip-text">
            <span class="toolbar-chip-name">${item.name}</span>
            <span class="toolbar-chip-desc">${item.desc}</span>
          </div>
        </label>
      `).join('');

      this.toolbarGrid.querySelectorAll('.toolbar-chip').forEach(chip => {
        const id = chip.getAttribute('data-id');
        const chk = chip.querySelector('input[type="checkbox"]');
        chk?.addEventListener('change', () => {
          this.toolbarSettings[id] = chk.checked;
          chip.classList.toggle('active', chk.checked);
          saveToolbarSettings(this.toolbarSettings);
          applyToolbarSettings(this.toolbarSettings);
        });
      });
    }

    // Presets
    this.btnPresetEssential?.addEventListener('click', () => {
      const essentials = ['hud-nav', 'hud-zoom', 'hud-fit', 'hud-filmstrip', 'hud-rotate-r', 'hud-crop', 'hud-eraser', 'hud-history', 'hud-save'];
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings[item.id] = essentials.includes(item.id);
      }
      this.syncToolbarUI();
      saveToolbarSettings(this.toolbarSettings);
      applyToolbarSettings(this.toolbarSettings);
      if (this.onToast) this.onToast('Sade / Temel araç çubuğu düzeni uygulandı');
    });

    this.btnPresetAll?.addEventListener('click', () => {
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings[item.id] = true;
      }
      this.syncToolbarUI();
      saveToolbarSettings(this.toolbarSettings);
      applyToolbarSettings(this.toolbarSettings);
      if (this.onToast) this.onToast('Tüm araçlar çubuğa eklendi');
    });

    this.btnPresetReset?.addEventListener('click', () => {
      for (const item of TOOLBAR_ITEMS) {
        this.toolbarSettings[item.id] = item.default;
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
  }

  syncToolbarUI() {
    if (!this.toolbarGrid) return;
    for (const item of TOOLBAR_ITEMS) {
      const isChecked = !!this.toolbarSettings[item.id];
      const chip = this.toolbarGrid.querySelector(`.toolbar-chip[data-id="${item.id}"]`);
      if (chip) {
        chip.classList.toggle('active', isChecked);
        const chk = chip.querySelector('input[type="checkbox"]');
        if (chk) chk.checked = isChecked;
      }
    }
  }

  async open() {
    this.isOpen = true;
    if (this.overlay) this.overlay.style.display = 'flex';

    this.toolbarSettings = getToolbarSettings();
    this.syncToolbarUI();

    if (this.api && typeof this.api.isContextMenuRegistered === 'function') {
      const isReg = await this.api.isContextMenuRegistered();
      if (this.txtContext) {
        this.txtContext.textContent = isReg ? 'Sağ Tık Menüsünden Kaldır' : 'Sağ Tık Menüsüne Ekle';
      }
      if (this.btnToggleContext) {
        this.btnToggleContext.classList.toggle('active', isReg);
      }
    }
  }

  close() {
    this.isOpen = false;
    if (this.overlay) this.overlay.style.display = 'none';
  }
}
