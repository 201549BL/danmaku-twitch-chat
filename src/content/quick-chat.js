// A chat box on the player. It is Twitch's own popout chat in an iframe, cropped
// and restyled to show only the input, so Twitch handles login, emotes and sending.
// Styles go into that iframe only; the page's own chat panel is never touched.
// Twitch's layout classes are !important, so overriding them there needs it too.
const DANMAKU_QUICK_CHAT_FRAME_CSS = `
  html.danmaku-quick-chat, html.danmaku-quick-chat body {
    background: transparent;
    overflow: hidden;
  }
  html.danmaku-quick-chat body { visibility: hidden; }
  html.danmaku-quick-chat body .chat-input,
  html.danmaku-quick-chat body [role="dialog"],
  html.danmaku-quick-chat body #seventv-root,
  html.danmaku-quick-chat body .seventv-emote-menu-wrap { visibility: visible; }
  html.danmaku-quick-chat body .chat-input {
    position: fixed;
    inset: auto 0 0;
    padding: 0 !important;
  }
  html.danmaku-quick-chat body .chat-input .chat-input__buttons-container,
  html.danmaku-quick-chat body .chat-input [data-test-selector^="chat-private-callout-queue"] {
    display: none !important;
  }
  html.danmaku-quick-chat body .chat-input [class*="font-scale--"] { background: transparent !important; }
  html.danmaku-quick-chat body .chat-input .chat-wysiwyg-input-box {
    box-sizing: border-box;
    min-height: 44px;
    padding: 1px 8px;
    border: 1px solid rgb(255 255 255 / 16%);
    border-radius: 22px;
    outline: 0;
    background: rgb(20 20 24 / 82%);
    box-shadow: none;
  }
  html.danmaku-quick-chat body .chat-input .chat-wysiwyg-input-box:focus-within {
    border-color: rgb(255 255 255 / 34%);
  }
`;

// Not Enter: it would press whichever button was clicked last.
const DANMAKU_QUICK_CHAT_KEY = 't';

class DanmakuQuickChat {
  constructor() {
    this.channel = null;
    this.root = null;
    this.frame = null;
    this.status = null;
    this.notice = null;
    this.isOpen = false;
    this.ready = false;
    this.openKeyHeld = false;
    this.escapeLocked = false;
    this.closeOnClick = false;
    this.frameDocument = null;
    this.keepLoadedId = null;
    this.failed = false;
    this.session = 0;
    this.frameObservers = [];
    this.timers = new Map();
    this.onStateChange = null;
    this._onKeyDown = (event) => this.onKeyDown(event);
    this._onPointerDown = (event) => this.onPointerDown(event);
    this._onFullscreen = () => this.lockEscape();
    this._onSettings = () => this.keepLoaded();
  }

  init() {
    // Capture on window so the opening key never reaches Twitch's shortcuts.
    window.addEventListener('keydown', this._onKeyDown, true);
    window.addEventListener('pointerdown', this._onPointerDown, true);
    document.addEventListener('fullscreenchange', this._onFullscreen);
    danmakuSettings.addListener(this._onSettings);
    this.keepLoadedId = setInterval(() => this.keepLoaded(), 1000);
  }

  // Twitch's chat takes a while to connect and fill in, so load it before it is
  // needed and keep it connected, also when Twitch replaces the player.
  keepLoaded() {
    if (!this.isAvailable()) {
      this.unload();
      this.failed = false;
      return;
    }
    const player = this.findPlayer();
    if (!player || this.failed) return;
    if (this.root && !player.contains(this.root)) this.unload();
    if (!this.root) this.load(player);
  }

  setChannel(channel) {
    if (channel === this.channel) return;
    this.unload();
    this.failed = false;
    this.channel = channel;
    this.onStateChange?.();
  }

  isAvailable() {
    return !!this.channel && danmakuSettings.get('quickChat') === true;
  }

  findPlayer() {
    return document.querySelector(DANMAKU_CONSTANTS.SELECTORS.PLAYER_CONTAINER);
  }

  setTimer(name, callback, delay) {
    this.clearTimer(name);
    this.timers.set(name, setTimeout(() => {
      this.timers.delete(name);
      callback();
    }, delay));
  }

  clearTimer(name) {
    clearTimeout(this.timers.get(name));
    this.timers.delete(name);
  }

  text(source) {
    return typeof DANMAKU_I18N === 'undefined' ? source : DANMAKU_I18N.text(source);
  }

  onKeyDown(event) {
    if (this.isOpen && !this.ready) {
      // Until Twitch's input exists, typing would trigger player shortcuts.
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === 'Escape') this.close();
      return;
    }
    if (event.key === 'Escape' && this.isOpen) {
      this.close();
      return;
    }
    if (!this.shouldOpenFor(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.openKeyHeld = true;
    this.open();
  }

  shouldOpenFor(event) {
    if (event.key?.toLowerCase() !== DANMAKU_QUICK_CHAT_KEY || event.repeat || event.isComposing || event.defaultPrevented) return false;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false;
    if (!this.isAvailable()) return false;
    const player = this.findPlayer();
    if (!player) return false;
    const target = event.target;
    if (target?.closest?.(
      'input, textarea, select, [contenteditable="true"], [role="textbox"], [role="dialog"], [role="menu"], [role="listbox"], #danmaku-settings-panel'
    )) return false;
    return true;
  }

  onPointerDown(event) {
    if (!this.isOpen) return;
    if (this.root?.contains(event.target)) return;
    if (event.target?.closest?.('.danmaku-chat-button')) return;
    this.close();
  }

  // In fullscreen the browser takes Escape to exit. While the box is open, have
  // Escape sent here instead; holding it still exits. Chromium only.
  lockEscape() {
    if (!this.isOpen || !document.fullscreenElement || !navigator.keyboard?.lock) return;
    this.clearTimer('unlock');
    this.escapeLocked = true;
    navigator.keyboard.lock(['Escape']).catch(() => {});
  }

  unlockEscape() {
    if (!this.escapeLocked) return;
    this.escapeLocked = false;
    navigator.keyboard.unlock();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (!this.isAvailable()) return;
    const player = this.findPlayer();
    if (!player) return;
    this.failed = false;
    this.keepLoaded();
    this.hideNotice();
    this.isOpen = true;
    this.root.classList.add('danmaku-quick-chat-box--open');
    this.lockEscape();
    this.onStateChange?.();
    if (this.ready) this.focusInput();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.clearTimer('send');
    this.root?.classList.remove('danmaku-quick-chat-box--open');
    this.input()?.blur();
    this.frame?.blur();
    window.focus();
    // Wait for the key to be released, or the same press would exit fullscreen.
    this.setTimer('unlock', () => this.unlockEscape(), 500);
    this.onStateChange?.();
  }

  load(player) {
    this.root = document.createElement('div');
    this.root.className = 'danmaku-quick-chat-box';
    this.status = document.createElement('div');
    this.status.className = 'danmaku-quick-chat-status';
    this.status.setAttribute('role', 'status');
    this.status.textContent = this.text('Loading chat…');
    this.notice = document.createElement('div');
    this.notice.className = 'danmaku-quick-chat-notice';
    this.notice.setAttribute('role', 'status');
    this.notice.hidden = true;
    this.frame = document.createElement('iframe');
    this.frame.title = this.text('Write in chat');
    this.frame.src = `https://www.twitch.tv/popout/${encodeURIComponent(this.channel)}/chat?darkpopout`;
    this.frame.addEventListener('load', () => this.onFrameLoad());
    this.root.append(this.frame, this.status, this.notice);
    player.appendChild(this.root);
    this.waitForInput(this.session, Date.now() + 20000);
  }

  // The frame can reload by itself, e.g. when Twitch moves the player element.
  onFrameLoad() {
    if (!this.ready || this.document() === this.frameDocument) return;
    this.disconnectFrame();
    this.root.classList.remove('danmaku-quick-chat-box--ready');
    this.waitForInput(this.session, Date.now() + 20000);
  }

  disconnectFrame() {
    for (const observer of this.frameObservers) observer.disconnect();
    this.frameObservers = [];
    this.frameDocument = null;
    this.ready = false;
  }

  document() {
    try {
      return this.frame?.contentDocument || null;
    } catch (error) {
      return null;
    }
  }

  input() {
    return this.document()?.querySelector(DANMAKU_CONSTANTS.SELECTORS.CHAT_INPUT) || null;
  }

  waitForInput(session, deadline) {
    if (session !== this.session) return;
    if (this.input()) {
      this.onFrameReady();
    } else if (Date.now() < deadline) {
      this.setTimer('ready', () => this.waitForInput(session, deadline), 100);
    } else {
      console.warn('[Danmaku] Quick chat input not found; Twitch may have changed its chat page');
      const wasOpen = this.isOpen;
      this.failed = true;
      this.status.textContent = this.text('Could not load Twitch chat.');
      this.setTimer('ready', () => this.unload(), wasOpen ? 4000 : 0);
    }
  }

  onFrameReady() {
    const doc = this.document();
    this.frameDocument = doc;
    const style = doc.createElement('style');
    style.textContent = DANMAKU_QUICK_CHAT_FRAME_CSS;
    doc.head.appendChild(style);
    doc.documentElement.classList.add('danmaku-quick-chat');
    doc.addEventListener('keydown', (event) => this.onFrameKeyDown(event), true);
    doc.addEventListener('pointerdown', (event) => this.onFramePointerDown(event), true);
    doc.addEventListener('click', () => this.onFrameClick(), true);

    const chat = this.input().closest('.chat-input') || doc.body;
    const layout = () => this.setTimer('layout', () => this.updateHeight(), 30);
    const layoutObserver = new MutationObserver(layout);
    layoutObserver.observe(chat, { childList: true, subtree: true, characterData: true });
    // Twitch opens its dialogs outside the input, directly under the body.
    layoutObserver.observe(doc.body, { childList: true });
    this.frameObservers.push(layoutObserver);

    const log = doc.querySelector(DANMAKU_CONSTANTS.SELECTORS.CHAT_CONTAINER);
    if (log) {
      const noticeObserver = new MutationObserver((mutations) => this.onChatLines(mutations));
      noticeObserver.observe(log, { childList: true, subtree: true });
      this.frameObservers.push(noticeObserver);
    }

    this.ready = true;
    this.root.classList.add('danmaku-quick-chat-box--ready');
    this.updateHeight();
    if (this.isOpen) this.focusInput();
  }

  focusInput() {
    this.frame.contentWindow.focus();
    this.input()?.focus();
  }

  isEmpty() {
    const input = this.input();
    if (!input) return true;
    // Emotes in the draft are images, so text alone does not tell.
    return !input.querySelector('img') &&
      !input.textContent.replace(/[\s\u200b\ufeff]/g, '');
  }

  // Everything but the input is hidden, so whatever is on screen above it is a
  // menu. Looking there also finds menus of add-ons such as BetterTTV, whose
  // closed shadow root cannot be inspected.
  hasPopup() {
    const doc = this.document();
    const box = doc?.querySelector('.chat-wysiwyg-input-box');
    if (!box) return false;
    const { left, top, width } = box.getBoundingClientRect();
    for (let y = top - 16; y > 0; y -= 24) {
      for (const x of [0.1, 0.5, 0.9]) {
        const hit = doc.elementFromPoint(left + width * x, y);
        if (hit && hit !== doc.documentElement && hit !== doc.body) return true;
      }
    }
    return false;
  }

  // The frame is always tall, so menus have room to open; only the notice needs
  // to know where the input starts.
  updateHeight() {
    const box = this.document()?.querySelector('.chat-wysiwyg-input-box');
    if (!box || !this.root) return;
    const height = Math.max(44, Math.ceil(box.getBoundingClientRect().height));
    this.root.style.setProperty('--danmaku-quick-chat-input-height', `${height}px`);
  }

  // The empty part of the frame covers the video, so clicking it closes the box
  // too, unless the click is to dismiss a menu, which happens on pointerdown.
  onFramePointerDown(event) {
    const doc = this.document();
    const empty = event.target === doc.documentElement || event.target === doc.body;
    this.closeOnClick = empty && !this.hasPopup();
  }

  // Closing on pointerdown would let the press put focus back in the hidden frame.
  onFrameClick() {
    if (!this.closeOnClick) return;
    this.closeOnClick = false;
    this.close();
  }

  onFrameKeyDown(event) {
    // Holding the opening key must not type it into the draft.
    if (this.openKeyHeld && event.repeat) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    this.openKeyHeld = false;
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      if (!this.hasPopup()) this.close();
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (!event.target?.closest?.(DANMAKU_CONSTANTS.SELECTORS.CHAT_INPUT)) return;
    if (this.isEmpty()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) this.close();
      return;
    }
    // Twitch sends it. An emptied input means it was accepted; Enter can also
    // pick a suggestion, or be refused, and then the draft stays.
    this.hideNotice();
    this.watchNoticesUntil = Date.now() + 5000;
    this.waitForSend(this.session, Date.now() + 2000);
  }

  waitForSend(session, deadline) {
    this.setTimer('send', () => {
      if (session !== this.session || !this.isOpen) return;
      if (this.isEmpty()) {
        // Leave a moment for Twitch to refuse the message, e.g. in slow mode.
        this.setTimer('send', () => {
          if (this.isEmpty() && this.notice?.hidden) this.close();
        }, 500);
      } else if (Date.now() < deadline) {
        this.waitForSend(session, deadline);
      }
    }, 50);
  }

  onChatLines(mutations) {
    if (!(Date.now() < this.watchNoticesUntil)) return;
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== 1) continue;
        const selector = DANMAKU_CONSTANTS.SELECTORS.CHAT_STATUS;
        const line = node.matches(selector) ? node : node.querySelector(selector);
        const message = line?.textContent.trim();
        if (message) this.showNotice(message);
      }
    }
  }

  showNotice(message) {
    if (!this.notice) return;
    this.notice.textContent = message;
    this.notice.hidden = false;
    this.setTimer('notice', () => this.hideNotice(), 6000);
  }

  hideNotice() {
    this.clearTimer('notice');
    if (this.notice) this.notice.hidden = true;
  }

  unload() {
    const wasOpen = this.isOpen;
    this.session++;
    for (const name of [...this.timers.keys()]) this.clearTimer(name);
    this.unlockEscape();
    this.disconnectFrame();
    this.root?.remove();
    this.root = null;
    this.frame = null;
    this.status = null;
    this.notice = null;
    this.isOpen = false;
    this.watchNoticesUntil = 0;
    if (wasOpen) this.onStateChange?.();
  }

  destroy() {
    clearInterval(this.keepLoadedId);
    this.unload();
    window.removeEventListener('keydown', this._onKeyDown, true);
    window.removeEventListener('pointerdown', this._onPointerDown, true);
    document.removeEventListener('fullscreenchange', this._onFullscreen);
    danmakuSettings.removeListener(this._onSettings);
  }
}
