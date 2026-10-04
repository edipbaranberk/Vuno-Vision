/**
 * Vuno Vision - Windows 11/12 System Integration Modal Dialog
 * Allows 1-click registry integration:
 * 1. Context Menu ("Vuno Vision ile Aç")
 * 2. Default Image Viewer Registration & Windows Settings
 * 3. Quick Snipping Tool & Clipboard Guide
 */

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

    this.renderDom();
    this.bindEvents();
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
                <h2 class="win-dialog-title">Ayarlar & Sistem Entegrasyonu</h2>
                <p class="win-dialog-subtitle">Varsayılan uygulama, sağ tık menüsü ve sistem kısayolları</p>
              </div>
            </div>
            <button type="button" class="win-dialog-close" id="btn-close-win-dialog" title="Kapat (ESC)">&times;</button>
          </div>

          <!-- Body Cards -->
          <div class="win-dialog-body">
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
                <div class="win-card-title">✂️ Ekran Kes - Kaydet & Pano Kısayolları</div>
                <div class="win-shortcuts-grid">
                  <div class="shortcut-item">
                    <kbd>INS</kbd> veya <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>S</kbd> veya <kbd>PrtScn</kbd>
                    <span>Anında Ekran Kesme & Video Kaydetme Aracı (Windows genelinde aktif)</span>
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

  async open() {
    this.isOpen = true;
    if (this.overlay) this.overlay.style.display = 'flex';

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
