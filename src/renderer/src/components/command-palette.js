/**
 * Vuno Vision - Command Palette (Ctrl+K)
 * Fast keyboard-first launcher for all viewer, AI, privacy, and export tools.
 */

import { t, watchLanguage } from '../core/i18n.js';

export class CommandPalette {
  /**
   * @param {HTMLElement} container
   * @param {() => Array<{ id: string, title: string, desc?: string, shortcut?: string, icon?: string, action: () => void }>} getCommands
   */
  constructor(container, getCommands) {
    this.container = container;
    this.getCommands = getCommands;
    this.isOpen = false;
    this.activeIndex = 0;
    this.filtered = [];

    this.renderDom();
    this.bindEvents();
    watchLanguage(this.container, () => {
      if (this.isOpen) this.renderList();
    });
  }

  renderDom() {
    this.container.className = 'command-palette-backdrop';
    this.container.style.display = 'none';
    this.container.innerHTML = `
      <div class="command-palette-modal" id="command-palette-modal">
        <div class="command-palette-search-row">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input type="text" class="command-palette-input" id="command-palette-input" data-i18n-placeholder="cmd.placeholder" placeholder="Komut veya özellik ara... (ör. sansür, 2x, kırp, ocr)" autocomplete="off" />
          <span class="command-palette-esc">ESC</span>
        </div>
        <div class="command-palette-list" id="command-palette-list"></div>
      </div>
    `;

    this.modal = this.container.querySelector('#command-palette-modal');
    this.input = this.container.querySelector('#command-palette-input');
    this.listEl = this.container.querySelector('#command-palette-list');
  }

  bindEvents() {
    this.container.addEventListener('pointerdown', (e) => {
      if (e.target === this.container) this.close();
    });

    this.input?.addEventListener('input', () => {
      this.activeIndex = 0;
      this.renderList();
    });

    this.input?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.filtered.length > 0) {
          this.activeIndex = (this.activeIndex + 1) % this.filtered.length;
          this.updateActiveItem();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.filtered.length > 0) {
          this.activeIndex = (this.activeIndex - 1 + this.filtered.length) % this.filtered.length;
          this.updateActiveItem();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = this.filtered[this.activeIndex];
        if (item) {
          this.close();
          item.action();
        }
      }
    });
  }

  renderList() {
    const q = (this.input?.value || '').trim().toLocaleLowerCase('tr-TR');
    const all = this.getCommands();
    this.filtered = q
      ? all.filter((c) => {
          const hay = `${c.title} ${c.desc || ''} ${c.keywords || ''}`.toLocaleLowerCase('tr-TR');
          return hay.includes(q);
        })
      : all;

    if (this.activeIndex >= this.filtered.length) {
      this.activeIndex = 0;
    }

    if (this.filtered.length === 0) {
      this.listEl.innerHTML = `<div class="command-palette-empty">${t('cmd.empty')}</div>`;
      return;
    }

    this.listEl.innerHTML = '';
    this.filtered.forEach((cmd, idx) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `command-palette-item${idx === this.activeIndex ? ' active' : ''}`;
      row.innerHTML = `
        <div class="cmd-item-main">
          <span class="cmd-item-badge">${cmd.badge || '⚡'}</span>
          <div class="cmd-item-text">
            <span class="cmd-item-title">${cmd.title}</span>
            ${cmd.desc ? `<span class="cmd-item-desc">${cmd.desc}</span>` : ''}
          </div>
        </div>
        ${cmd.shortcut ? `<kbd class="cmd-item-kbd">${cmd.shortcut}</kbd>` : ''}
      `;
      row.addEventListener('click', () => {
        this.close();
        cmd.action();
      });
      row.addEventListener('mouseenter', () => {
        this.activeIndex = idx;
        this.updateActiveItem();
      });
      this.listEl.appendChild(row);
    });
  }

  updateActiveItem() {
    const items = this.listEl.querySelectorAll('.command-palette-item');
    items.forEach((el, idx) => {
      el.classList.toggle('active', idx === this.activeIndex);
      if (idx === this.activeIndex) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  open() {
    this.isOpen = true;
    this.activeIndex = 0;
    this.container.style.display = 'flex';
    if (this.input) {
      this.input.value = '';
      this.renderList();
      requestAnimationFrame(() => this.input.focus());
    }
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.container.style.display = 'none';
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }
}
