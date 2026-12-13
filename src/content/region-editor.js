class DanmakuRegionEditor {
  constructor(options = {}) {
    this.onOpenSettings = options.onOpenSettings || null;
    this.getStats = options.getStats || (() => null);
    this.overlay = null;
    this.container = null;
    this.rowGuides = null;
    this.hovered = false;
    this.keyboardFocus = false;
    this.dragState = null;
    this.resizeObserver = null;
    this._statsPollId = null;
    this._hoverOffTimer = null;
    this._boundOnMouseMove = (e) => this.onMouseMove(e);
    this._boundOnDragMove = (e) => this.onDrag(e);
    this._boundOnDragEnd = (e) => this.endDrag();
    this._settingsListener = () => this.update();
  }

  attach(overlay) {
    if (!overlay || !overlay.container) return;
    if (this.container) return;
    this.overlay = overlay;
    this.build();
    danmakuSettings.addListener(this._settingsListener);
    window.addEventListener('danmaku-renderer-status', this._settingsListener);
    document.addEventListener('mousemove', this._boundOnMouseMove);
    this.resizeObserver = new ResizeObserver(() => this.update());
    this.resizeObserver.observe(this.overlay.container);
    this._statsPollId = setInterval(() => this.updateDropsBadge(), 1000);
  }

  build() {
    this.rowGuides = document.createElement('div');
    this.rowGuides.className = 'danmaku-row-guides';
    this.rowGuides.setAttribute('aria-hidden', 'true');
    this.overlay.container.appendChild(this.rowGuides);

    this.container = document.createElement('div');
    this.container.className = 'danmaku-region-editor';
    this.container.innerHTML = `
      <div class="dre-handle dre-handle-top" data-edge="top"></div>
      <div class="dre-handle dre-handle-bottom" data-edge="bottom"></div>
      <div class="dre-toolbar" data-edge="middle" title="Drag to move region">
        <svg class="dre-grip" width="14" height="20" viewBox="0 0 14 20" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="4" r="1.4"/><circle cx="10" cy="4" r="1.4"/>
          <circle cx="4" cy="10" r="1.4"/><circle cx="10" cy="10" r="1.4"/>
          <circle cx="4" cy="16" r="1.4"/><circle cx="10" cy="16" r="1.4"/>
        </svg>
        <div class="dre-quick">
          <span class="dre-quick-label">Rows</span>
          <div class="dre-stepper">
            <button type="button" data-quick-action="rows-dec" title="Fewer rows"></button>
            <span data-quick-value="rows"></span>
            <button type="button" data-quick-action="rows-inc" title="More rows"></button>
          </div>
        </div>
        <div class="dre-quick">
          <span class="dre-quick-label">Size</span>
          <div class="dre-stepper">
            <button type="button" data-quick-action="font-dec" title="Smaller text"></button>
            <span data-quick-value="fontSize"></span>
            <button type="button" data-quick-action="font-inc" title="Larger text"></button>
          </div>
        </div>
        <button class="dre-drops" type="button" data-drops title="" hidden>
          <span data-drop-count></span><span class="danmaku-info-icon" aria-hidden="true"></span>
        </button>
        <span class="danmaku-tooltip" id="dre-drops-help" title="">The overlay skipped messages in the last 10 seconds because the queue was full or the display limit was reached. See More → Test &amp; diagnostics.</span>
        <button class="dre-settings-btn" type="button" data-action="open-settings" title="Open danmaku settings">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
            <path d="M10 2h4l.6 2.6a8 8 0 0 1 1.5.7l2.4-1.4 2.8 2.8-1.4 2.4c.3.5.5 1 .6 1.5L23 11v3l-2.6.6a8 8 0 0 1-.7 1.5l1.4 2.4-2.8 2.8-2.4-1.4a8 8 0 0 1-1.5.6L14 23h-4l-.6-2.6a8 8 0 0 1-1.5-.7l-2.4 1.4-2.8-2.8 1.4-2.4a8 8 0 0 1-.6-1.5L1 14v-3l2.6-.6a8 8 0 0 1 .7-1.5L2.9 6.5l2.8-2.8 2.4 1.4a8 8 0 0 1 1.5-.6Z"/>
            <circle cx="12" cy="12.5" r="3.5"/>
          </svg>
        </button>
      </div>
    `;
    if (typeof DANMAKU_I18N !== 'undefined') DANMAKU_I18N.localizeTree(this.container);
    this.overlay.container.appendChild(this.container);

    this.container.querySelectorAll('[data-edge]').forEach((handle) => {
      handle.addEventListener('pointerdown', (e) =>
        this.startDrag(e, handle, handle.getAttribute('data-edge'))
      );
    });

    this.dropHelp = new DanmakuTooltip();
    const drops = this.container.querySelector('[data-drops]');
    drops.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.dropHelp.bind(drops, this.container.querySelector('#dre-drops-help'));

    this.container.querySelectorAll('[data-action], [data-quick-action]').forEach((btn) => {
      btn.setAttribute('aria-label', btn.title);
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (btn.dataset.action === 'open-settings') this.onOpenSettings?.();
        else this.handleQuickAction(btn.dataset.quickAction);
      });
    });

    this.container.addEventListener('focusin', (e) => {
      this.keyboardFocus = e.target.matches(':focus-visible');
      this.applyActive();
    });
    this.container.addEventListener('focusout', () => {
      this.keyboardFocus = false;
      this.applyActive();
    });

    this.update();
    this.applyActive();
  }

  handleQuickAction(action) {
    switch (action) {
      case 'rows-inc':
        danmakuSettings.set('rows', danmakuSettings.get('rows') + 1);
        break;
      case 'rows-dec':
        danmakuSettings.set('rows', danmakuSettings.get('rows') - 1);
        break;
      case 'font-inc':
        danmakuSettings.set('fontSize', danmakuSettings.get('fontSize') + 2);
        break;
      case 'font-dec':
        danmakuSettings.set('fontSize', danmakuSettings.get('fontSize') - 2);
        break;
    }
  }

  updateQuickValues() {
    if (!this.container) return;
    const rows = danmakuSettings.get('rows');
    const size = danmakuSettings.get('fontSize');
    const limits = DANMAKU_CONSTANTS.LIMITS;
    this.container.querySelector('[data-quick-value="rows"]').textContent = rows;
    this.container.querySelector('[data-quick-value="fontSize"]').textContent = `${size}px`;
    this.container.querySelector('[data-quick-action="rows-dec"]').disabled = rows <= limits.minRows;
    this.container.querySelector('[data-quick-action="rows-inc"]').disabled = rows >= limits.maxRows;
    this.container.querySelector('[data-quick-action="font-dec"]').disabled = size <= limits.minFontSize;
    this.container.querySelector('[data-quick-action="font-inc"]').disabled = size >= limits.maxFontSize;
  }

  updateDropsBadge() {
    const badge = this.container?.querySelector('[data-drops]');
    if (!badge) return;
    const stats = this.getStats();
    const n = stats?.recent?.total || 0;
    if (n === 0) {
      if (badge.hidden) return;
      this.dropHelp.hide();
      if (badge === document.activeElement) {
        this.container.querySelector('[data-action="open-settings"]').focus({ preventScroll: true });
      }
      badge.hidden = true;
      badge.classList.remove('dre-drops-heavy');
      return;
    }
    badge.hidden = false;
    badge.querySelector('[data-drop-count]').textContent = typeof DANMAKU_I18N === 'undefined'
      ? `⚠ ${n} dropped/10s`
      : DANMAKU_I18N.t('regionDroppedShort', `⚠ ${n} dropped/10s`, [String(n)]);
    badge.classList.toggle('dre-drops-heavy', n >= 20);
  }

  onMouseMove(e) {
    if (this.dragState) return;
    if (!this.container) return;
    if (this.keyboardFocus) {
      this.keyboardFocus = false;
      this.applyActive();
    }
    if (this.container.contains(e.target)) {
      this.setHover(true);
      return;
    }
    const rect = this.container.getBoundingClientRect();
    if (rect.width === 0 || e.target?.closest?.('#danmaku-settings-panel')) {
      this.setHover(false);
      return;
    }
    const HOVER_PAD_Y = 10;
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top - HOVER_PAD_Y &&
      e.clientY <= rect.bottom + HOVER_PAD_Y;
    this.setHover(inside);
  }

  setHover(on) {
    if (on) {
      if (this._hoverOffTimer !== null) {
        clearTimeout(this._hoverOffTimer);
        this._hoverOffTimer = null;
      }
      if (this.hovered) return;
      this.hovered = true;
      this.applyActive();
      this.applyPauseState();
      return;
    }
    if (!this.hovered) return;
    if (this._hoverOffTimer !== null) return;
    this._hoverOffTimer = setTimeout(() => {
      this._hoverOffTimer = null;
      this.hovered = false;
      this.applyActive();
      this.applyPauseState();
    }, 250);
  }

  applyActive() {
    if (!this.container) return;
    const active = this.hovered || this.keyboardFocus || !!this.dragState;
    if (!active) this.dropHelp.hide();
    this.container.classList.toggle('dre-active', active);
    if (this.rowGuides) this.rowGuides.classList.toggle('dre-active', active);
  }

  applyPauseState() {
    const overlayEl = this.overlay?.container;
    if (!overlayEl) return;
    const shouldPause = !!(this.hovered && danmakuSettings.get('pauseOnHover'));
    overlayEl.classList.toggle('danmaku-paused', shouldPause);
  }

  update() {
    this.updateBandPosition();
    this.updateRowGuides();
    this.updateQuickValues();
    this.applyPauseState();
  }

  updateBandPosition() {
    if (!this.container) return;
    const top = danmakuSettings.get('regionTop');
    const height = Math.min(100 - top, danmakuSettings.get('regionHeight'));
    this.container.style.top = `${top}%`;
    this.container.style.height = `${height}%`;

    // Keep the toolbar off the messages and on the same side throughout a move.
    if (this.dragState?.edge === 'middle') return;
    const playerHeight = this.overlay.container.offsetHeight;
    const above = playerHeight * top / 100;
    const below = playerHeight * (100 - top - height) / 100;
    const spaceNeeded = 60;
    this.container.dataset.toolbar = below >= spaceNeeded ? 'below' : above >= spaceNeeded ? 'above' : 'inside';
  }

  updateRowGuides() {
    if (!this.rowGuides || !this.overlay?.container) return;
    const geometry = DANMAKU_CONSTANTS.laneGeometry(danmakuSettings, this.overlay.container.offsetHeight || 0, this.overlay.container.dataset?.danmakuRenderer === 'webgpu');
    const rows = geometry.count;
    const fontSizePx = geometry.footprint;
    // Keep the first and last labels when possible, then space the others out.
    const pitch = rows > 1 ? geometry.top(1) - geometry.top(0) : fontSizePx;
    const labelStep = pitch > 0 ? Math.ceil(21 / pitch) : rows;

    this.rowGuides.innerHTML = '';

    for (let i = 0; i < rows; i++) {
      const top = geometry.top(i);
      const guide = document.createElement('div');
      guide.className = `danmaku-row-guide${geometry.overlapping ? ' danmaku-row-guide-warn' : ''}`;
      guide.style.top = `${top}px`;
      guide.style.height = `${fontSizePx}px`;

      const label = document.createElement('span');
      label.className = 'danmaku-row-guide-label';
      const showLabel = i === 0 || (i >= labelStep && (rows - 1 - i) % labelStep === 0);
      label.hidden = fontSizePx < 18 || !showLabel;
      label.textContent = typeof DANMAKU_I18N === 'undefined'
        ? `Row ${i + 1}`
        : DANMAKU_I18N.t('regionRowNumber', `Row ${i + 1}`, [String(i + 1)]);
      guide.appendChild(label);

      this.rowGuides.appendChild(guide);
    }
  }

  startDrag(e, handle, edge) {
    if (e.button !== 0 || !this.overlay?.container) return;
    const rect = this.overlay.container.getBoundingClientRect();
    this.dragState = {
      edge,
      handle,
      pointerId: e.pointerId,
      overlayHeight: rect.height,
      startY: e.clientY,
      origTop: danmakuSettings.get('regionTop'),
      origHeight: danmakuSettings.get('regionHeight'),
    };
    try {
      handle.setPointerCapture(e.pointerId);
    } catch (_) {}
    handle.addEventListener('pointermove', this._boundOnDragMove);
    handle.addEventListener('pointerup', this._boundOnDragEnd);
    handle.addEventListener('pointercancel', this._boundOnDragEnd);
    this.container.classList.add('dre-dragging');
    this.applyActive();
    e.preventDefault();
    e.stopPropagation();
  }

  onDrag(e) {
    if (!this.dragState) return;
    if (this.dragState.overlayHeight <= 0) return;

    const dyPct = ((e.clientY - this.dragState.startY) / this.dragState.overlayHeight) * 100;
    const { edge, origTop, origHeight } = this.dragState;

    if (edge === 'top') {
      const origBottom = origTop + origHeight;
      const newTop = Math.max(0, Math.min(origBottom - 5, origTop + dyPct));
      danmakuSettings.setMany({ regionTop: newTop, regionHeight: origBottom - newTop });
    } else if (edge === 'bottom') {
      const newHeight = Math.max(5, Math.min(100 - origTop, origHeight + dyPct));
      danmakuSettings.set('regionHeight', newHeight);
    } else if (edge === 'middle') {
      const newTop = Math.max(0, Math.min(100 - origHeight, origTop + dyPct));
      danmakuSettings.set('regionTop', newTop);
    }
  }

  endDrag() {
    if (!this.dragState) return;
    const { handle, pointerId } = this.dragState;
    if (handle) {
      handle.removeEventListener('pointermove', this._boundOnDragMove);
      handle.removeEventListener('pointerup', this._boundOnDragEnd);
      handle.removeEventListener('pointercancel', this._boundOnDragEnd);
      try {
        handle.releasePointerCapture(pointerId);
      } catch (_) {}
    }
    this.dragState = null;
    if (this.container) this.container.classList.remove('dre-dragging');
    this.updateBandPosition();
    this.applyActive();
  }

  destroy() {
    this.dropHelp?.hide();
    danmakuSettings.removeListener(this._settingsListener);
    window.removeEventListener('danmaku-renderer-status', this._settingsListener);
    document.removeEventListener('mousemove', this._boundOnMouseMove);
    if (this._hoverOffTimer !== null) {
      clearTimeout(this._hoverOffTimer);
      this._hoverOffTimer = null;
    }
    if (this.dragState) this.endDrag();
    if (this._statsPollId !== null) {
      clearInterval(this._statsPollId);
      this._statsPollId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.overlay?.container) {
      this.overlay.container.classList.remove('danmaku-paused');
    }
    if (this.container) {
      this.container.remove();
      this.container = null;
    }
    if (this.rowGuides) {
      this.rowGuides.remove();
      this.rowGuides = null;
    }
    this.overlay = null;
  }
}
