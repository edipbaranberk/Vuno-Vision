/**
 * Vuno Vision - Smart Gallery Component
 * Step 10: Smart Gallery, Duplicate & Similar Image Detection System
 * Windows 11 Fluent UI, 100% Local & Private, Real incremental progress,
 * and Safe Recycle Bin cleanup with explicit confirmations.
 */

import { SmartGalleryEngine } from '../core/smart-gallery-engine.js';
import { ComparisonView } from './comparison-view.js';
import { t, watchLanguage } from '../core/i18n.js';

export class SmartGallery {
  /**
   * @param {HTMLElement} container 
   * @param {object} imageLoader 
   * @param {Function} onOpenFileInViewer - callback(filePath)
   */
  constructor(container, imageLoader, onOpenFileInViewer = null) {
    this.container = container;
    this.imageLoader = imageLoader;
    this.onOpenFileInViewer = onOpenFileInViewer;

    this.engine = new SmartGalleryEngine({
      api: typeof window !== 'undefined' ? window.vunoAPI : null,
    });

    this.isOpen = false;
    this.activeFilter = 'all'; // 'all' | 'exact' | 'visual' | 'similar'
    this.currentDirectory = null;
    this.activeConfirmationFile = null;

    this.initDOM();
  }

  initDOM() {
    this.view = document.createElement('div');
    this.view.className = 'smart-gallery-view';
    this.view.style.display = 'none';

    this.view.innerHTML = `
      <div class="smart-gallery-backdrop"></div>
      <div class="smart-gallery-window">
        <!-- Header -->
        <div class="sg-header">
          <div class="sg-header-left">
            <div class="sg-icon-box">
              <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 7h8m-8 4h5m-5 4h7"/></svg>
            </div>
            <div>
              <h2 class="sg-title" data-i18n="sg.title">Akıllı galeri</h2>
              <p class="sg-subtitle" data-i18n="sg.subtitle">Sunucu yok. Kopyalar ve benzerler bu bilgisayarda bulunur.</p>
            </div>
          </div>

          <!-- Category Counts Summary Pills -->
          <div class="sg-stats-pills">
            <div class="sg-pill exact" data-filter="exact" data-i18n-title="sg.exactTip" title="Bayt bayt aynı dosyalar">
              <span class="pill-dot"></span>
              <span class="pill-text" data-i18n="sg.exact">Birebir kopya</span>
              <span class="pill-num" id="sg-exact-count">0</span>
            </div>
            <div class="sg-pill visual" data-filter="visual" data-i18n-title="sg.visualTip" title="Aynı görsel, farklı kalite, boyut veya biçim">
              <span class="pill-dot"></span>
              <span class="pill-text" data-i18n="sg.visual">Görsel kopya</span>
              <span class="pill-num" id="sg-visual-count">0</span>
            </div>
            <div class="sg-pill similar" data-filter="similar" data-i18n-title="sg.similarTip" title="Aynı sahneden benzer kareler">
              <span class="pill-dot"></span>
              <span class="pill-text" data-i18n="sg.similar">Benzer fotoğraf</span>
              <span class="pill-num" id="sg-similar-count">0</span>
            </div>
          </div>

          <div class="sg-header-actions">
            <button type="button" class="sg-btn" id="sg-btn-rescan" data-i18n-title="sg.rescan" title="Yeniden tara">
              <svg viewBox="0 0 24 24"><path d="M23 4v6h-6m-9-3a9 9 0 1 0 8.7 5.7"/></svg>
              <span data-i18n="sg.rescan">Yeniden tara</span>
            </button>
            <button type="button" class="sg-close-btn" id="sg-btn-close" data-i18n-title="common.closeEsc" title="Kapat (ESC)">✕</button>
          </div>
        </div>

        <!-- Scanning Progress Banner (Real incremental progress) -->
        <div class="sg-progress-banner" id="sg-progress-banner" style="display: none;">
          <div class="sg-progress-top">
            <div class="sg-progress-info">
              <div class="sg-spinner-mini"></div>
              <span class="sg-progress-text" id="sg-progress-text" data-i18n="sg.scanning">Taranıyor...</span>
            </div>
            <div class="sg-progress-right">
              <span class="sg-progress-counter" id="sg-progress-counter">0 / 0</span>
              <button type="button" class="sg-cancel-btn" id="sg-btn-cancel" data-i18n="common.cancelWord">İptal</button>
            </div>
          </div>
          <div class="sg-progress-track">
            <div class="sg-progress-fill" id="sg-progress-fill" style="width: 0%;"></div>
          </div>
        </div>

        <!-- Filter Tab Bar -->
        <div class="sg-filter-bar">
          <div class="sg-tabs">
            <button type="button" class="sg-tab active" data-tab="all"><span data-i18n="sg.allGroups">Tüm gruplar</span> (<span id="sg-tab-total">0</span>)</button>
            <button type="button" class="sg-tab" data-tab="exact"><span data-i18n="sg.exactTab">Birebir aynılar</span> (<span id="sg-tab-exact">0</span>)</button>
            <button type="button" class="sg-tab" data-tab="visual"><span data-i18n="sg.visualTab">Görsel kopyalar</span> (<span id="sg-tab-visual">0</span>)</button>
            <button type="button" class="sg-tab" data-tab="similar"><span data-i18n="sg.similarTab">Benzer fotoğraflar</span> (<span id="sg-tab-similar">0</span>)</button>
          </div>
          <div class="sg-potential-savings" id="sg-potential-savings" data-i18n="sg.savingsZero">Gereksiz kopya boyutu: 0 MB</div>
        </div>

        <!-- Groups Content Area -->
        <div class="sg-content" id="sg-content">
          <!-- Groups rendered dynamically -->
          <div class="sg-empty-state" id="sg-empty-state">
            <div class="sg-empty-icon">✓</div>
            <span class="sg-empty-title" data-i18n="sg.emptyTitle">Kopya veya benzer fotoğraf yok</span>
            <span class="sg-empty-desc" data-i18n="sg.emptyDesc">Tarama bitince gruplar burada listelenir.</span>
          </div>
        </div>
      </div>

      <!-- Safe Trash Confirmation Modal -->
      <div class="sg-confirm-modal" id="sg-confirm-modal" style="display: none;">
        <div class="sg-confirm-box">
          <div class="sg-confirm-icon">
            <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
          </div>
          <h3 class="sg-confirm-title" data-i18n="sg.trashTitle">Geri dönüşüm kutusuna taşı</h3>
          <p class="sg-confirm-desc">
            <span data-i18n="sg.trashDesc">Seçilen dosya kalıcı silinmez. Geri dönüşüm kutusundan geri alınabilir.</span>
            <br>
            <strong id="sg-confirm-filename">-</strong>
          </p>
          <div class="sg-confirm-actions">
            <button type="button" class="sg-confirm-btn btn-cancel" id="sg-confirm-cancel" data-i18n="common.cancelWord">İptal</button>
            <button type="button" class="sg-confirm-btn btn-trash-confirm" id="sg-confirm-proceed" data-i18n="sg.trashMove">Geri dönüşüm kutusuna taşı</button>
          </div>
        </div>
      </div>
    `;

    this.container.appendChild(this.view);

    // Side-by-side comparison view
    this.comparisonView = new ComparisonView(
      this.container,
      this.imageLoader,
      (filePath, file) => this.promptTrashConfirmation(filePath, file),
      (filePath) => {
        this.close();
        if (typeof this.onOpenFileInViewer === 'function') {
          this.onOpenFileInViewer(filePath);
        }
      }
    );

    // Elements
    this.btnClose = this.view.querySelector('#sg-btn-close');
    this.btnRescan = this.view.querySelector('#sg-btn-rescan');
    this.btnCancel = this.view.querySelector('#sg-btn-cancel');
    this.content = this.view.querySelector('#sg-content');
    this.emptyState = this.view.querySelector('#sg-empty-state');
    this.progressBanner = this.view.querySelector('#sg-progress-banner');
    this.progressText = this.view.querySelector('#sg-progress-text');
    this.progressCounter = this.view.querySelector('#sg-progress-counter');
    this.progressFill = this.view.querySelector('#sg-progress-fill');
    this.exactCount = this.view.querySelector('#sg-exact-count');
    this.visualCount = this.view.querySelector('#sg-visual-count');
    this.similarCount = this.view.querySelector('#sg-similar-count');
    this.tabTotal = this.view.querySelector('#sg-tab-total');
    this.tabExact = this.view.querySelector('#sg-tab-exact');
    this.tabVisual = this.view.querySelector('#sg-tab-visual');
    this.tabSimilar = this.view.querySelector('#sg-tab-similar');
    this.savingsLabel = this.view.querySelector('#sg-potential-savings');

    // Confirm modal elements
    this.confirmModal = this.view.querySelector('#sg-confirm-modal');
    this.confirmFileName = this.view.querySelector('#sg-confirm-filename');
    this.btnConfirmCancel = this.view.querySelector('#sg-confirm-cancel');
    this.btnConfirmProceed = this.view.querySelector('#sg-confirm-proceed');

    this.initEvents();
    watchLanguage(this.view, () => {
      this.updateCounters();
      if (this.engine && (this.engine.exactGroups?.length || this.engine.visualGroups?.length || this.engine.similarGroups?.length)) {
        this.renderGroups();
      }
    });
  }

  initEvents() {
    this.btnClose.addEventListener('click', () => this.close());
    this.btnCancel.addEventListener('click', () => {
      this.engine.cancel();
      this.progressText.textContent = t('sg.cancelled');
      setTimeout(() => {
        if (!this.engine.isScanning) {
          this.progressBanner.style.display = 'none';
        }
      }, 1000);
    });

    this.btnRescan.addEventListener('click', () => {
      if (this.currentDirectory) {
        this.startScan(this.currentDirectory);
      }
    });

    // Tab buttons
    const tabs = this.view.querySelectorAll('.sg-tab');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeFilter = tab.getAttribute('data-tab');
        this.renderGroups();
      });
    });

    // Pill filters
    const pills = this.view.querySelectorAll('.sg-pill');
    pills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const filter = pill.getAttribute('data-filter');
        this.activeFilter = filter;
        tabs.forEach((t) => {
          t.classList.toggle('active', t.getAttribute('data-tab') === filter);
        });
        this.renderGroups();
      });
    });

    // Confirm modal handlers
    this.btnConfirmCancel.addEventListener('click', () => {
      this.confirmModal.style.display = 'none';
      this.activeConfirmationFile = null;
    });

    this.btnConfirmProceed.addEventListener('click', async () => {
      if (this.activeConfirmationFile) {
        const targetPath = this.activeConfirmationFile;
        this.confirmModal.style.display = 'none';
        this.activeConfirmationFile = null;
        await this.executeTrash(targetPath);
      }
    });
  }

  /**
   * Open the Smart Gallery view and trigger scan for current directory
   * @param {string} dirPath 
   * @param {Array<object>} [providedFiles] 
   */
  async open(dirPath, providedFiles = null) {
    this.currentDirectory = dirPath;
    this.isOpen = true;
    this.view.style.display = 'flex';
    requestAnimationFrame(() => this.view.classList.add('visible'));

    if (dirPath || providedFiles) {
      await this.startScan(dirPath, providedFiles);
    }
  }

  /**
   * Close the Smart Gallery view
   */
  close() {
    this.isOpen = false;
    this.view.classList.remove('visible');
    setTimeout(() => {
      if (!this.isOpen) {
        this.view.style.display = 'none';
      }
    }, 200);

    if (this.comparisonView.isOpen) {
      this.comparisonView.close();
    }
    this.confirmModal.style.display = 'none';
  }

  /**
   * Start scanning directory with incremental UI updates
   * @param {string} dirPath 
   * @param {Array<object>} [providedFiles] 
   */
  async startScan(dirPath, providedFiles = null) {
    if (this.engine.isScanning) {
      this.engine.cancel();
    }

    this.progressBanner.style.display = 'flex';
    this.progressText.textContent = t('sg.preparing');
    this.progressCounter.textContent = '0 / 0';
    this.progressFill.style.width = '0%';

    try {
      await this.engine.scanDirectory(dirPath, providedFiles, (progress) => {
        this.handleScanProgress(progress);
      });
    } catch (err) {
      if (err.message && err.message.includes('iptal')) {
        this.progressText.textContent = t('sg.cancelled');
      } else {
        this.progressText.textContent = `Hata: ${err.message}`;
      }
    } finally {
      setTimeout(() => {
        if (!this.engine.isScanning) {
          this.progressBanner.style.display = 'none';
        }
      }, 1200);
      this.updateCounters();
      this.renderGroups();
    }
  }

  handleScanProgress(data) {
    const { phase, scanned, total, statusText, exactGroups, visualGroups, similarGroups } = data;

    if (this.progressText && statusText) {
      this.progressText.textContent = statusText;
    }

    if (this.progressCounter && total > 0) {
      this.progressCounter.textContent = `${scanned.toLocaleString('tr-TR')} / ${total.toLocaleString('tr-TR')}`;
    }

    if (this.progressFill && total > 0) {
      const pct = Math.min(100, Math.round((scanned / total) * 100));
      this.progressFill.style.width = `${pct}%`;
    }

    this.updateCounters();

    // Incremental rendering: If exact groups are found early, show them immediately!
    if (phase === 'exact_complete' || phase === 'visual_hashing' || phase === 'clustering') {
      this.renderGroups();
    }
  }

  updateCounters() {
    const exactCount = this.engine.exactGroups.length;
    const visualCount = this.engine.visualGroups.length;
    const similarCount = this.engine.similarGroups.length;
    const totalGroups = exactCount + visualCount + similarCount;

    if (this.exactCount) this.exactCount.textContent = exactCount;
    if (this.visualCount) this.visualCount.textContent = visualCount;
    if (this.similarCount) this.similarCount.textContent = similarCount;

    if (this.tabTotal) this.tabTotal.textContent = totalGroups;
    if (this.tabExact) this.tabExact.textContent = exactCount;
    if (this.tabVisual) this.tabVisual.textContent = visualCount;
    if (this.tabSimilar) this.tabSimilar.textContent = similarCount;

    // Calculate potential disk space savings from exact duplicates
    let wastedBytes = 0;
    for (const g of this.engine.exactGroups) {
      wastedBytes += g.wastedBytes || 0;
    }
    if (this.savingsLabel) {
      this.savingsLabel.textContent = t('sg.savings', { size: this.formatBytes(wastedBytes) });
    }
  }

  /**
   * Render groups according to active filter
   */
  renderGroups() {
    const { exactGroups, visualGroups, similarGroups } = this.engine;
    let groupsToRender = [];

    if (this.activeFilter === 'all') {
      groupsToRender = [...exactGroups, ...visualGroups, ...similarGroups];
    } else if (this.activeFilter === 'exact') {
      groupsToRender = exactGroups;
    } else if (this.activeFilter === 'visual') {
      groupsToRender = visualGroups;
    } else if (this.activeFilter === 'similar') {
      groupsToRender = similarGroups;
    }

    // Clear content
    this.content.innerHTML = '';

    if (groupsToRender.length === 0) {
      this.emptyState.style.display = 'flex';
      this.content.appendChild(this.emptyState);
      return;
    }

    this.emptyState.style.display = 'none';

    for (const group of groupsToRender) {
      const groupEl = document.createElement('div');
      groupEl.className = `sg-group-box type-${group.type}`;

      groupEl.innerHTML = `
        <div class="sg-group-header">
          <div class="sg-group-title-row">
            <span class="sg-badge sg-badge-${group.type}">${group.badgeText}</span>
            <h4 class="sg-group-heading">${group.type === 'exact' ? t('sg.catExact') : group.type === 'visual' ? t('sg.catVisual') : t('sg.catSimilar')}</h4>
            <span class="sg-group-count">${t('sg.fileCount', { count: group.files.length })}</span>
            ${group.wastedBytes ? `<span class="sg-group-waste">${t('sg.saveChance', { size: this.formatBytes(group.wastedBytes) })}</span>` : ''}
          </div>

          <div class="sg-group-actions">
            <button type="button" class="sg-btn-compare" title="${t('sg.compare')}">
              <svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/></svg>
              <span>${t('sg.compare')}</span>
            </button>
          </div>
        </div>

        <div class="sg-group-grid"></div>
      `;

      const grid = groupEl.querySelector('.sg-group-grid');
      const btnCompare = groupEl.querySelector('.sg-btn-compare');

      btnCompare.addEventListener('click', () => {
        this.comparisonView.open(group);
      });

      for (const file of group.files) {
        const card = document.createElement('div');
        card.className = 'sg-card';
        if (file.isRecommended) {
          card.classList.add('recommended-card');
        }

        const safeImgUrl = `vuno://file/${encodeURI(file.path.replace(/\\/g, '/'))}`;

        card.innerHTML = `
          <div class="sg-card-thumb-box">
            <img class="sg-card-img" src="${safeImgUrl}" alt="${file.name}" loading="lazy" />
            ${file.isRecommended ? `<span class="sg-best-badge" title="${file.recommendReason || t('sg.bestScore')}">★ ${t('sg.recommended')}</span>` : ''}
            <span class="sg-format-tag">${(file.ext || '').replace('.', '').toUpperCase()}</span>
          </div>

          <div class="sg-card-info">
            <span class="sg-card-name" title="${file.path}">${file.name}</span>
            <div class="sg-card-details">
              <span class="sg-card-dim">${file.width && file.height ? `${file.width} × ${file.height}` : '-'}</span>
              <span class="sg-card-dot">•</span>
              <span class="sg-card-size">${this.formatBytes(file.size)}</span>
            </div>
            ${file.recommendReason ? `<div class="sg-card-reason">${file.recommendReason}</div>` : ''}
          </div>

          <div class="sg-card-footer">
            <button type="button" class="sg-card-btn btn-trash" title="${t('sg.trashShort')}">
              <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              <span>${t('sg.trashShort')}</span>
            </button>
            <button type="button" class="sg-card-btn btn-open" title="${t('sg.openViewer')}">
              <svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </button>
          </div>
        `;

        const btnTrash = card.querySelector('.btn-trash');
        const btnOpen = card.querySelector('.btn-open');

        btnTrash.addEventListener('click', (e) => {
          e.stopPropagation();
          this.promptTrashConfirmation(file.path, file);
        });

        btnOpen.addEventListener('click', (e) => {
          e.stopPropagation();
          this.close();
          if (typeof this.onOpenFileInViewer === 'function') {
            this.onOpenFileInViewer(file.path);
          }
        });

        grid.appendChild(card);
      }

      this.content.appendChild(groupEl);
    }
  }

  /**
   * Open safe trash confirmation modal
   */
  promptTrashConfirmation(filePath, file) {
    this.activeConfirmationFile = filePath;
    if (this.confirmFileName) {
      this.confirmFileName.textContent = `${file.name || filePath} (${this.formatBytes(file.size)})`;
    }
    this.confirmModal.style.display = 'flex';
  }

  /**
   * Execute trash via engine & IPC
   */
  async executeTrash(filePath) {
    try {
      const res = await this.engine.trashFile(filePath);
      if (res && res.success) {
        this.updateCounters();
        this.renderGroups();

        if (this.comparisonView.isOpen) {
          // If comparison view is active, update or close it
          if (this.comparisonView.activeGroup) {
            this.comparisonView.activeGroup.files = this.comparisonView.activeGroup.files.filter(
              (f) => f.path.toLowerCase() !== filePath.toLowerCase()
            );
            if (this.comparisonView.activeGroup.files.length >= 2) {
              this.comparisonView.open(this.comparisonView.activeGroup);
            } else {
              this.comparisonView.close();
            }
          }
        }
      } else {
        alert(res?.error || t('sg.trashFailed'));
      }
    } catch (err) {
      alert(t('sg.error', { message: err.message }));
    }
  }

  formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(i > 1 ? 1 : 0)} ${sizes[i]}`;
  }
}
