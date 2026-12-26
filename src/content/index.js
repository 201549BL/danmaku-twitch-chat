const DANMAKU_TRANSLATION_FEEDBACK_URLS = Object.freeze({
  ja: 'https://github.com/201549BL/danmaku-twitch-chat/issues/new?template=translation-feedback.yml&title=%5Bja%5D%20Translation%20feedback',
  zh_CN: 'https://github.com/201549BL/danmaku-twitch-chat/issues/new?template=translation-feedback.yml&title=%5Bzh_CN%5D%20Translation%20feedback',
  zh_TW: 'https://github.com/201549BL/danmaku-twitch-chat/issues/new?template=translation-feedback.yml&title=%5Bzh_TW%5D%20Translation%20feedback',
});

class DanmakuController {
  constructor() {
    this.detector = null;
    this.observer = null;
    this.overlay = null;
    this.renderer = null;
    this.regionEditor = null;
    this.settingsPanel = null;
    this.mockChat = null;
    this.playerToggle = null;
    this.quickChat = null;
    this.initialized = false;
    this.isVod = false;
    this._videoEl = null;
    this._videoListeners = null;
    this._videoFindTimeoutId = null;
    this._successfulSessionRecorded = false;
  }

  async start() {
    await danmakuSettings.load();
    danmakuSettings.addListener(() => this.onSettingsChange());

    this.quickChat = new DanmakuQuickChat();
    this.quickChat.init();

    this.detector = new TwitchDetector();
    this.detector.init((event) => this.onChannelChange(event));

    this.initSettingsPanel();
    this.initPlayerToggle();
    this.setupMessageListener();
    this.autoDetectUsername();

    console.log('[Danmaku] Extension initialized');
  }

  setupMessageListener() {
    if (!chrome?.runtime?.onMessage?.addListener) return;
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg?.action === 'open-settings') {
        this.settingsPanel?.open();
      }
    });
  }

  autoDetectUsername() {
    if (danmakuSettings.get('highlightUsername')) return;
    let attempts = 0;
    const maxAttempts = 6;
    const tryDetect = () => {
      if (danmakuSettings.get('highlightUsername')) return;
      attempts++;
      const name = this.detectTwitchUsername();
      if (name) {
        danmakuSettings.set('highlightUsername', name);
        console.log('[Danmaku] Auto-detected Twitch username:', name);
        return;
      }
      if (attempts < maxAttempts) {
        setTimeout(tryDetect, 2500);
      }
    };
    setTimeout(tryDetect, 1500);
  }

  detectTwitchUsername() {
    return (
      this.detectUsernameFromDOM() ||
      this.detectUsernameFromLocalStorage() ||
      this.detectUsernameFromCookies() ||
      null
    );
  }

  detectUsernameFromDOM() {
    const selectors = [
      '[data-a-target="user-menu-toggle"] [data-a-target="user-display-name"]',
      '[data-a-target="user-display-name"]',
      'a[data-a-target="user-channel-link"]',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el?.textContent?.trim();
      if (text && this.looksLikeUsername(text)) {
        return text.toLowerCase();
      }
    }
    return null;
  }

  detectUsernameFromLocalStorage() {
    try {
      const keys = ['last_login', 'login', 'name'];
      for (const key of keys) {
        const val = localStorage.getItem(key);
        if (val && this.looksLikeUsername(val)) {
          return val.toLowerCase();
        }
      }
    } catch (e) {}
    return null;
  }

  detectUsernameFromCookies() {
    try {
      const cookies = {};
      for (const part of document.cookie.split(';')) {
        const idx = part.indexOf('=');
        if (idx < 0) continue;
        const k = part.slice(0, idx).trim();
        const v = decodeURIComponent(part.slice(idx + 1).trim());
        cookies[k] = v;
      }
      const keys = ['login', 'name'];
      for (const key of keys) {
        const val = cookies[key];
        if (val && this.looksLikeUsername(val)) {
          return val.toLowerCase();
        }
      }
    } catch (e) {}
    return null;
  }

  looksLikeUsername(s) {
    return /^[a-zA-Z0-9_]{3,25}$/.test(s);
  }

  initSettingsPanel() {
    if (this.settingsPanel) return;
    this.mockChat = new MockChatGenerator((msg) => this.injectMockMessage(msg));
    this.settingsPanel = new DanmakuSettingsPanel({
      onMockMessage: () => this.mockChat.emitOne(),
      onMockSpam: () => {
        if (!this.renderer || !this.overlay?.isReady()) return false;
        this.mockChat.emitSpam(14);
        return true;
      },
      onMockHighlight: () => {
        if (!this.renderer || !this.overlay?.isReady()) return false;
        return this.mockChat.emitHighlightTest();
      },
      onClearMessages: () => this.renderer?.clear(),
      onAutoMock: (on) => (on ? this.mockChat.start(1000) : this.mockChat.stop()),
      getStats: () => this.renderer?.getDropStats() || null,
      onOpenReview: () => this.openExternalLink(
        `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews`
      ),
      onOpenFeedback: () => this.openExternalLink(
        'https://github.com/201549BL/danmaku-twitch-chat/issues/new/choose'
      ),
      onOpenGuide: () => this.openExternalLink(
        'https://github.com/201549BL/danmaku-twitch-chat#usage'
      ),
      onOpenPrivacy: () => this.openExternalLink(
        'https://github.com/201549BL/danmaku-twitch-chat/blob/main/PRIVACY.md'
      ),
      onOpenChangelog: () => this.openExternalLink(
        'https://github.com/201549BL/danmaku-twitch-chat/blob/main/CHANGELOG.md'
      ),
      onOpenTranslationFeedback: (locale) => {
        const url = DANMAKU_TRANSLATION_FEEDBACK_URLS[locale];
        if (url) this.openExternalLink(url);
      },
    });
    this.settingsPanel.init();
  }

  initPlayerToggle() {
    if (this.playerToggle) return;
    this.playerToggle = new DanmakuPlayerToggle({
      onOpenSettings: () => this.settingsPanel?.open(),
      quickChat: this.quickChat,
    });
    if (this.quickChat) this.quickChat.onStateChange = () => this.playerToggle?.updateState();
    this.playerToggle.init();
  }

  injectMockMessage(msg) {
    if (!this.renderer || !this.overlay?.isReady()) return;
    this.renderer.addMessage(msg);
  }

  onChannelChange(event) {
    console.log('[Danmaku] Channel change:', event);
    this.quickChat?.setChannel(event.isStreamPage && !event.isVod ? event.channel : null);

    if (event.isStreamPage && event.channel) {
      if (this.initialized && event.previousChannel) {
        this.shutdown();
      }
      this.isVod = event.isVod || false;
      this.initialize();
    } else {
      this.shutdown();
    }
  }

  initialize() {
    if (this.initialized) return;

    this.overlay = new DanmakuOverlay();
    this.overlay.init();

    this.renderer = new DanmakuRenderer(this.overlay);
    this.renderer.init();

    this.observer = new ChatObserver();
    this.observer.init(
      (message) => this.onChatMessage(message),
      this.isVod,
      this.detector?.getChannel()
    );

    this.regionEditor = new DanmakuRegionEditor({
      onOpenSettings: () => this.settingsPanel?.open(),
      getStats: () => this.renderer?.getDropStats() || null,
    });
    this.regionEditor.attach(this.overlay);

    this._attachVideoPauseWatcher();

    this.initialized = true;
    console.log('[Danmaku] Components initialized, isVod:', this.isVod);
  }

  _attachVideoPauseWatcher() {
    this._detachVideoPauseWatcher();
    if (!this.isVod) return;

    let ticks = 0;
    const sync = () => {
      this._videoFindTimeoutId = null;
      if (!this.initialized && ticks > 0) return;
      ticks++;
      this._syncVideoPauseState();
      this._videoFindTimeoutId = setTimeout(sync, 500);
    };
    sync();
  }

  _findVideoElement() {
    const playerContainer =
      document.querySelector(DANMAKU_CONSTANTS.SELECTORS.PLAYER_CONTAINER) ||
      document.querySelector(DANMAKU_CONSTANTS.SELECTORS.PLAYER);
    return (playerContainer && playerContainer.querySelector('video')) || null;
  }

  _wireVideoPause(video) {
    if (this._videoEl === video) {
      this._applyVideoPauseState();
      return;
    }
    this._removeVideoPauseListeners();
    this._videoEl = video;
    const handler = () => this._syncVideoPauseState();
    video.addEventListener('play', handler);
    video.addEventListener('pause', handler);
    video.addEventListener('playing', handler);
    this._videoListeners = { handler };
    this._applyVideoPauseState();
  }

  _syncVideoPauseState() {
    const currentVideo = this._findVideoElement();
    if (currentVideo && currentVideo !== this._videoEl) {
      this._wireVideoPause(currentVideo);
      return;
    }
    this._applyVideoPauseState();
  }

  _applyVideoPauseState() {
    const container = this.overlay?.container;
    if (!container) return;
    const enabled = danmakuSettings.get('pauseOnVideoPause');
    const paused = !!(this.isVod && enabled && this._videoEl && this._videoEl.paused);
    container.classList.toggle('danmaku-paused-video', paused);
  }

  _detachVideoPauseWatcher() {
    if (this._videoFindTimeoutId !== null) {
      clearTimeout(this._videoFindTimeoutId);
      this._videoFindTimeoutId = null;
    }
    this._removeVideoPauseListeners();
    this._videoEl = null;
    if (this.overlay?.container) {
      this.overlay.container.classList.remove('danmaku-paused-video');
    }
  }

  _removeVideoPauseListeners() {
    if (this._videoEl && this._videoListeners) {
      const { handler } = this._videoListeners;
      this._videoEl.removeEventListener('play', handler);
      this._videoEl.removeEventListener('pause', handler);
      this._videoEl.removeEventListener('playing', handler);
    }
    this._videoListeners = null;
  }

  onChatMessage(message) {
    if (!danmakuSettings.get('enabled')) return;
    if (!this.renderer) return;

    if (!this._successfulSessionRecorded) {
      this._successfulSessionRecorded = true;
      DANMAKU_ENGAGEMENT.recordSuccessfulSession().catch((error) => {
        console.warn('[Danmaku] Failed to record a successful session:', error);
      });
    }

    this.renderer.addMessage(message);
  }

  openExternalLink(url) {
    chrome.runtime.sendMessage({ action: 'open-external-link', url }).catch((error) => {
      console.warn('[Danmaku] Failed to open link:', error);
    });
  }

  onSettingsChange() {
    if (this.renderer) {
      this.renderer.onSettingsChange();
    }
    if (this.overlay) {
      this.overlay.updateAppearance();
      this.overlay.updateVisibility();
    }
    this._applyVideoPauseState();
  }

  shutdown() {
    this._detachVideoPauseWatcher();
    if (this.observer) {
      this.observer.destroy();
      this.observer = null;
    }
    if (this.regionEditor) {
      this.regionEditor.destroy();
      this.regionEditor = null;
    }
    if (this.renderer) {
      this.renderer.destroy();
      this.renderer = null;
    }
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
    this.initialized = false;
    console.log('[Danmaku] Shutdown complete');
  }

  destroy() {
    this.shutdown();
    if (this.mockChat) {
      this.mockChat.destroy();
      this.mockChat = null;
    }
    if (this.quickChat) {
      this.quickChat.destroy();
      this.quickChat = null;
    }
    if (this.playerToggle) {
      this.playerToggle.destroy();
      this.playerToggle = null;
    }
    if (this.settingsPanel) {
      this.settingsPanel.destroy();
      this.settingsPanel = null;
    }
    if (this.detector) {
      this.detector.destroy();
      this.detector = null;
    }
  }
}

const danmakuController = new DanmakuController();
danmakuController.start();
