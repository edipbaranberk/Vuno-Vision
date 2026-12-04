/**
 * Vuno Vision — Floating Dark-Glass Context Menu
 * Used for both main photo right-click and filmstrip thumbnail right-click.
 */

export class ContextMenu {
  constructor() {
    this.el = null;
    this._onDocClick = (e) => {
      if (this.el && !this.el.contains(e.target)) this.close();
    };
    this._onKeyDown = (e) => {
      if (e.key === 'Escape') this.close();
    };
    this._onClose = () => this.close();
  }

  _ensureDom() {
    if (this.el) return;
    const menu = document.createElement('div');
    menu.className = 'vuno-ctx-menu';
    menu.style.display = 'none';
    document.body.appendChild(menu);
    this.el = menu;

    document.addEventListener('pointerdown', this._onDocClick, true);
    document.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('blur', this._onClose);
    window.addEventListener('resize', this._onClose);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {Array<{ type?: 'sep', icon?: string, label?: string, shortcut?: string, danger?: boolean, disabled?: boolean, action?: Function }>} items
   */
  open(x, y, items) {
    this._ensureDom();
    this.el.innerHTML = '';

    for (const item of items) {
      if (item.type === 'sep') {
        const sep = document.createElement('div');
        sep.className = 'vuno-ctx-sep';
        this.el.appendChild(sep);
        continue;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vuno-ctx-item${item.danger ? ' danger' : ''}`;
      if (item.disabled) btn.disabled = true;

      const iconSpan = document.createElement('span');
      iconSpan.className = 'vuno-ctx-icon';
      iconSpan.textContent = item.icon || '';

      const labelSpan = document.createElement('span');
      labelSpan.className = 'vuno-ctx-label';
      labelSpan.textContent = item.label || '';

      btn.appendChild(iconSpan);
      btn.appendChild(labelSpan);

      if (item.shortcut) {
        const kbd = document.createElement('span');
        kbd.className = 'vuno-ctx-kbd';
        kbd.textContent = item.shortcut;
        btn.appendChild(kbd);
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.close();
        if (typeof item.action === 'function') item.action();
      });
      this.el.appendChild(btn);
    }

    this.el.style.display = 'flex';
    this.el.style.left = '0px';
    this.el.style.top = '0px';

    const rect = this.el.getBoundingClientRect();
    const pad = 10;
    const left = Math.min(Math.max(pad, x), window.innerWidth - rect.width - pad);
    const top = Math.min(Math.max(pad, y), window.innerHeight - rect.height - pad);
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  close() {
    if (this.el) this.el.style.display = 'none';
  }
}
