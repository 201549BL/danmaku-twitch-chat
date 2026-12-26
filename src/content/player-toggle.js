class DanmakuPlayerToggle {
  constructor(options = {}) {
    this.onOpenSettings = options.onOpenSettings || null;
    this.quickChat = options.quickChat || null;
    this.button = null;
    this.chatButton = null;
    this.controlsContainer = null;
    this.attachCheckInterval = null;
    this._settingsListener = () => this.updateState();
  }

  init() {
    this.findAndAttach();
    if (this.attachCheckInterval === null) {
      this.attachCheckInterval = setInterval(() => this.findAndAttach(), 1000);
    }
    danmakuSettings.addListener(this._settingsListener);
  }

  findAndAttach() {
    const candidates = Array.from(
      document.querySelectorAll('[data-a-target="player-controls"]')
    ).map((controls) => ({
      controls,
      rightControls: controls.querySelector('.player-controls__right-control-group'),
    })).filter(({ rightControls }) => rightControls);

    const visibleCandidates = candidates.filter(({ controls }) => this.isVisible(controls));
    const currentVisible = visibleCandidates.find(
      ({ rightControls }) => rightControls === this.controlsContainer
    );
    const target =
      currentVisible ||
      visibleCandidates[visibleCandidates.length - 1] ||
      candidates[0];

    if (target) {
      this.attach(target.rightControls);
    }
  }

  isVisible(element) {
    if (element.isConnected === false) return false;
    if (typeof element.getClientRects !== 'function') return true;
    return element.getClientRects().length > 0;
  }

  attach(container) {
    if (this.button?.parentNode === container) return;
    this.controlsContainer = container;

    if (!this.button) {
      this.button = document.createElement('button');
      this.button.className = 'danmaku-player-toggle';
      this.button.setAttribute('aria-label', 'Toggle Danmaku Chat Overlay');
      this.button.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <circle cx="4" cy="5" r="1.6"/>
          <circle cx="8" cy="12" r="1.6"/>
          <circle cx="3" cy="19" r="1.6"/>
          <path d="M9 5h12M13 12h7M8 19h10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
        <span class="danmaku-player-toggle-tooltip">
          <span data-tooltip-title>Danmaku: ON</span>
          <span class="danmaku-player-toggle-tooltip-hint">Right-click for settings</span>
        </span>
      `;
      if (typeof DANMAKU_I18N !== 'undefined') DANMAKU_I18N.localizeTree(this.button);

      this.button.addEventListener('click', (e) => this.onClick(e));
      this.button.addEventListener('contextmenu', (e) => this.onRightClick(e));
    }

    container.insertBefore(this.button, container.firstChild);
    this.updateState();
  }

  onClick(e) {
    if (e.shiftKey) {
      this.onOpenSettings?.();
      return;
    }
    const current = danmakuSettings.get('enabled');
    danmakuSettings.set('enabled', !current);
  }

  onRightClick(e) {
    e.preventDefault();
    this.onOpenSettings?.();
  }

  updateChatButton() {
    const container = this.button?.parentNode;
    if (!this.quickChat?.isAvailable() || !container) {
      this.chatButton?.remove();
      return;
    }
    if (!this.chatButton) {
      this.chatButton = document.createElement('button');
      this.chatButton.className = 'danmaku-player-toggle danmaku-chat-button';
      this.chatButton.setAttribute('aria-label', 'Write in chat');
      this.chatButton.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <path d="M4 5h16v11H11l-4 4v-4H4z"/>
          <path d="M8 10.5h8"/>
        </svg>
        <span class="danmaku-player-toggle-tooltip">
          <span>Write in chat</span>
          <span class="danmaku-player-toggle-tooltip-hint">Or press T</span>
        </span>
      `;
      if (typeof DANMAKU_I18N !== 'undefined') DANMAKU_I18N.localizeTree(this.chatButton);
      this.chatButton.addEventListener('click', () => this.quickChat.toggle());
    }
    if (this.chatButton.parentNode !== container) {
      container.insertBefore(this.chatButton, this.button);
    }
    this.chatButton.setAttribute('aria-expanded', String(this.quickChat.isOpen));
  }

  updateState() {
    if (!this.button) return;
    this.updateChatButton();
    const enabled = danmakuSettings.get('enabled');
    this.button.setAttribute('aria-pressed', String(enabled));
    this.button.classList.toggle('danmaku-player-toggle--off', !enabled);
    const titleEl = this.button.querySelector('[data-tooltip-title]');
    if (titleEl) {
      const source = enabled ? 'Danmaku: ON' : 'Danmaku: OFF';
      titleEl.textContent = typeof DANMAKU_I18N === 'undefined'
        ? source
        : DANMAKU_I18N.text(source);
    }
  }

  destroy() {
    danmakuSettings.removeListener(this._settingsListener);
    if (this.attachCheckInterval !== null) {
      clearInterval(this.attachCheckInterval);
      this.attachCheckInterval = null;
    }
    if (this.button) {
      this.button.remove();
      this.button = null;
    }
    this.chatButton?.remove();
    this.chatButton = null;
    this.controlsContainer = null;
  }
}
