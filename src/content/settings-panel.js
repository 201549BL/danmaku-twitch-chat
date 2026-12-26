const settingsText = (source) =>
  typeof DANMAKU_I18N === 'undefined' ? source : DANMAKU_I18N.text(source);
const settingsMessage = (key, fallback, substitutions) =>
  typeof DANMAKU_I18N === 'undefined'
    ? fallback
    : DANMAKU_I18N.t(key, fallback, substitutions);

class DanmakuSettingsPanel {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.getStats = callbacks.getStats || (() => null);
    this.panel = null;
    this.rendererStatus = globalThis.window?.__danmakuRendererStatus || null;
    this._boundRendererStatus = (event) => {
      this.rendererStatus = event.detail;
      this.updateRendererStatus();
    };
    this.editingUsernames = false;
    this.previewTarget = null;
    this.busyHovered = false;
    this.translationFeedbackLocale = null;
    this.opened = false;
    this.autoMockOn = false;
    this.dragState = null;
    this._boundOnMouseMove = (e) => this.onDrag(e);
    this._boundOnMouseUp = () => this.endDrag();
    this._boundOnFullscreen = () => this.handleFullscreenChange();
    this._settingsListener = () => {
      this.loadValues();
      this.scheduleSavedFlash();
    };
    this._statusTimer = null;
    this._savedFlashTimer = null;
    this._statsPollId = null;
  }

  scheduleSavedFlash() {
    if (!this.opened) return;
    if (this._savedFlashTimer) clearTimeout(this._savedFlashTimer);
    this._savedFlashTimer = setTimeout(() => {
      this._savedFlashTimer = null;
      this.flashStatus('Saved');
    }, 500);
  }

  init() {
    this.build();
    this.attach();
    this.motionPreview = new DanmakuMotionPreview(this.panel.querySelector('.dsp-motion-preview'));
    this.buildReleaseNotes();
    this.configureTranslationFeedback();
    this.buildBadgeChips();
    this.buildTextEffectStyleOptions();
    this.buildSignatureMixOptions();
    this.buildDescribedSelects();
    this.bindEvents();
    this.loadValues();
    this.loadFontOptions();
  }

  async loadFontOptions() {
    const select = this.panel?.querySelector('[data-setting="fontFamily"]');
    const status = this.panel?.querySelector('[data-font-status]');
    if (!select) return;

    select.disabled = true;
    select.innerHTML = '';
    const loading = document.createElement('option');
    loading.value = 'system';
    loading.textContent = settingsText('Loading installed fonts…');
    select.appendChild(loading);
    if (status) status.textContent = settingsText('Reading fonts installed on this device…');

    try {
      const response = await chrome.runtime.sendMessage({ action: 'get-font-list' });
      const fonts = Array.isArray(response?.fonts) ? response.fonts : [];
      select.innerHTML = '';

      const defaultOption = document.createElement('option');
      defaultOption.value = 'system';
      defaultOption.textContent = settingsText('Default');
      select.appendChild(defaultOption);

      for (const font of fonts) {
        const option = document.createElement('option');
        option.value = font;
        option.textContent = font;
        select.appendChild(option);
      }

      const selected = danmakuSettings.get('fontFamily');
      const available = selected === 'system' || fonts.includes(selected);
      if (!available) danmakuSettings.set('fontFamily', 'system');
      select.value = available ? selected : 'system';
      select.disabled = false;
      if (status) {
        status.textContent = response?.error
          ? settingsText('Installed fonts are unavailable; using Default.')
          : settingsText('Fonts are read from this device and never uploaded.');
        status.hidden = !response?.error;
      }
    } catch (error) {
      select.innerHTML = '';
      const defaultOption = document.createElement('option');
      defaultOption.value = 'system';
      defaultOption.textContent = settingsText('Default');
      select.appendChild(defaultOption);
      select.value = 'system';
      select.disabled = false;
      danmakuSettings.set('fontFamily', 'system');
      if (status) status.textContent = settingsText('Installed fonts are unavailable; using Default.');
    }
  }

  buildBadgeChips() {
    const container = this.panel.querySelector('[data-badge-chips]');
    if (!container) return;
    const roles = DANMAKU_CONSTANTS.HIGHLIGHT_BADGE_ROLES || [];
    container.innerHTML = '';
    for (const role of roles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dsp-btn dsp-btn-sm';
      btn.setAttribute('data-action', 'highlight-badge');
      btn.setAttribute('data-role', role.key);
      btn.textContent = settingsText(role.label);
      container.appendChild(btn);
    }
  }

  previewMotion(mode = danmakuSettings.get('animationMode')) {
    const stationary = DANMAKU_CONSTANTS.STATIONARY_MODES.includes(mode);
    const duration = danmakuSettings.get(stationary ? 'popFadeLifetime' : 'duration');
    const busy = this.busyHovered || !!this.busySwitch?.matches(':focus-visible');
    const time = busy ? DANMAKU_CONSTANTS.messageTime(duration, stationary, 1) : duration;
    this.motionPreview?.update(mode, time, busy);
  }

  bindBusyPreview(toggle) {
    this.busySwitch = toggle;
    const row = toggle.closest('.dsp-row');
    const hover = (event) => {
      if (event.pointerType === 'touch') return;
      this.busyHovered = event.type === 'pointerenter';
      this.previewMotion();
    };
    row.addEventListener('pointerenter', hover);
    row.addEventListener('pointerleave', hover);
    row.addEventListener('pointercancel', hover);
    toggle.addEventListener('focus', () => this.previewMotion());
    toggle.addEventListener('blur', () => this.previewMotion());
  }

  buildTextEffectStyleOptions() {
    const container = this.panel.querySelector('[data-username-effect-styles]');
    if (!container) return;
    container.innerHTML = '';
    for (const style of DANMAKU_CONSTANTS.TEXT_EFFECT_STYLES || []) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'dsp-btn dsp-btn-sm';
      button.setAttribute('data-action', 'username-effect-style');
      button.setAttribute('data-value', style.key);
      button.textContent = settingsText(style.label);
      container.appendChild(button);
      this.bindChoiceHelp(button, style);
      this.bindUsernamePreview(button, 'style', style);
    }
    this.buildOptionGuide('usernameEffectStyle', DANMAKU_CONSTANTS.TEXT_EFFECT_STYLES);
  }

  bindUsernamePreview(target, key, entry) {
    const preview = { [key]: entry.key, label: settingsText(entry.label) };
    const showPreview = (event) => {
      if (event.pointerType === 'touch' || this.previewTarget === target) return;
      if (event.type === 'focusin' && !event.target.matches(':focus-visible')) return;
      this.previewTarget = target;
      this.renderUsernameEffectPreview(preview);
    };
    const resetPreview = () => {
      if (this.previewTarget === target) this.resetUsernamePreview();
    };
    // Opening the editor can place a style button under a stationary pointer.
    target.addEventListener('pointermove', showPreview);
    target.addEventListener('pointerleave', resetPreview);
    target.addEventListener('focusin', showPreview);
    target.addEventListener('focusout', resetPreview);
  }

  resetUsernamePreview() {
    this.previewTarget = null;
    this.renderUsernameEffectPreview();
  }

  bindChoiceHelp(control, entry, hoverTarget = control) {
    const tip = document.createElement('span');
    tip.id = `dsp-tip-${control.dataset.action}-${entry.key}`;
    tip.className = 'danmaku-tooltip';
    tip.textContent = settingsText(entry.description);
    this.panel.appendChild(tip);
    this.help.bind(control, tip, {
      pinOnClick: false,
      hoverTarget,
      group: control.closest('[data-signature-mix-settings]'),
    });
  }

  buildOptionGuide(key, entries) {
    const tip = this.panel.querySelector(`#dsp-tip-${key}`);
    for (const entry of entries) {
      const row = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = settingsText(entry.label);
      row.append(name, ' ', settingsText(entry.description));
      tip.appendChild(row);
    }
  }

  buildDescribedSelects() {
    // Customizable native selects expose each option to CSS and focus events.
    // With an OS picker, keep the comparison guide next to the field.
    const inline = CSS.supports('appearance: base-select') && CSS.supports('selector(::picker(select))');
    const build = (key, entries, previewKey) => {
      const select = this.panel.querySelector(`#dsp-${key}`);
      if (inline) {
        select.classList.add('dsp-described');
        this.panel.querySelector(`#dsp-tip-${key}`).previousElementSibling.hidden = true;
        if (key === 'animationMode') {
          const preview = (event) => {
            if (event.target.tagName === 'OPTION' && event.target.value !== this.motionPreview.mode) {
              this.previewMotion(event.target.value);
            }
          };
          // Opening the picker under a stationary pointer must not override keyboard focus.
          select.addEventListener('pointermove', preview);
          select.addEventListener('focusin', preview);
          select.addEventListener('pointerleave', () => this.previewMotion());
          select.addEventListener('focusout', () => {
            if (!select.matches(':open')) this.previewMotion();
          });
        }
        if (previewKey) {
          // Escape can close the picker without a pointerleave on the hovered
          // option. Keyboard focus may still be on a different option.
          select.addEventListener('focusout', () => {
            if (!select.matches(':open') && select.contains(this.previewTarget)) {
              this.resetUsernamePreview();
            }
          });
        }
      } else {
        this.buildOptionGuide(key, entries);
      }
      for (const entry of entries) {
        const option = document.createElement('option');
        option.value = entry.key;
        option.textContent = settingsText(entry.label);
        option.setAttribute('aria-label', option.textContent);
        option.setAttribute('aria-description', settingsText(entry.description));
        if (inline && previewKey) this.bindUsernamePreview(option, previewKey, entry);
        select.appendChild(option);
      }
    };
    build('usernameEffect', DANMAKU_CONSTANTS.TEXT_EFFECTS, 'effect');
    build('usernameEffectPalette', DANMAKU_CONSTANTS.TEXT_EFFECT_PALETTES, 'palette');
    build('usernameEffectScope', [
      { key: 'favorites', label: 'Favorites only', description: 'Animate names that match your favorite chatters or badge roles.' },
      { key: 'everyone', label: 'All chatters', description: 'With the DOM renderer, busy chat limits effects to favorites.' },
    ]);
    build('animationMode', [
      { key: 'scroll', label: 'Scroll', description: 'Classic right-to-left scroll across the player.' },
      { key: 'reverse', label: 'Reverse', description: 'Same as scroll but left-to-right.' },
      { key: 'drift', label: 'Drift', description: 'Right-to-left scroll with a slow vertical wobble.' },
      { key: 'popFade', label: 'Pop & fade', description: 'Messages pop in at a random spot, hold briefly, then fade out.' },
      { key: 'slideUp', label: 'Slide up', description: 'Messages slide in from below, hold, then drift up and fade.' },
    ]);
    build('renderer', [
      { key: 'dom', label: 'DOM', description: 'Use up to 10 rows, 100 active messages and a base rate of 20 messages per second.' },
      { key: 'auto', label: 'Auto (default)', description: 'Use WebGPU when available and fall back to DOM.' },
      { key: 'webgpu', label: 'WebGPU', description: 'Use GPU acceleration for up to 48 rows and 300 active messages.' },
    ]);
  }

  buildSignatureMixOptions() {
    const buildPool = (selector, entries, action, previewKey) => {
      const container = this.panel.querySelector(selector);
      if (!container) return;
      container.innerHTML = '';
      for (const entry of entries || []) {
        const label = document.createElement('label');
        label.className = 'dsp-choice';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.setAttribute('data-action', action);
        checkbox.setAttribute('data-value', entry.key);
        const text = document.createElement('span');
        text.textContent = settingsText(entry.label);
        const badge = document.createElement('small');
        badge.className = 'dsp-new-badge';
        badge.textContent = settingsText('New');
        badge.hidden = true;
        label.appendChild(checkbox);
        label.appendChild(text);
        label.appendChild(badge);
        this.bindUsernamePreview(label, previewKey, entry);
        container.appendChild(label);
        this.bindChoiceHelp(checkbox, entry, label);
      }
    };
    this.buildOptionGuide('signatureEffects', DANMAKU_CONSTANTS.TEXT_EFFECTS);
    this.buildOptionGuide('signaturePalettes', DANMAKU_CONSTANTS.TEXT_EFFECT_PALETTES);
    buildPool(
      '[data-signature-effect-pool]',
      DANMAKU_CONSTANTS.TEXT_EFFECTS,
      'signature-effect-toggle',
      'effect'
    );
    buildPool(
      '[data-signature-palette-pool]',
      DANMAKU_CONSTANTS.TEXT_EFFECT_PALETTES,
      'signature-palette-toggle',
      'palette'
    );
  }

  build() {
    this.panel = document.createElement('div');
    this.panel.id = 'danmaku-settings-panel';
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'Settings');
    this.panel.innerHTML = this.template();
    if (typeof DANMAKU_I18N !== 'undefined') DANMAKU_I18N.localizeTree(this.panel);
    this.panel.style.display = 'none';
  }

  template() {
    // The help button is a sibling of the label so it never toggles its control.
    const info = (id, hint = '') => `
      <button type="button" class="dsp-info"><span class="danmaku-info-icon" aria-hidden="true"></span></button>
      <span class="danmaku-tooltip" id="dsp-tip-${id}">${hint}</span>`;
    const caption = (id, label, hint = '') => `
      <span class="dsp-caption">
        <label for="dsp-${id}">${label}</label>
        ${info(id, hint)}
      </span>`;
    const choiceHeading = (id, label) => `
      <span class="dsp-caption dsp-choice-heading">
        <strong>${label}</strong>
        ${info(id)}
      </span>`;
    return `
      <div class="dsp-header" data-drag-handle>
        <span class="dsp-title">
          <svg class="dsp-logo" viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="6" cy="9" r="2" fill="#ff85cf"/>
            <circle cx="10" cy="16" r="2" fill="#71ef94"/>
            <circle cx="5" cy="23" r="2" fill="#ffd166"/>
            <path d="M11 9h18M15 16h11M10 23h14" stroke="white" stroke-width="3" stroke-linecap="round"/>
          </svg>
          Danmaku
        </span>
        <span class="dsp-status" data-status role="status"></span>
        <input type="checkbox" role="switch" data-setting="enabled" aria-label="Enabled" title="Toggle Danmaku Chat Overlay" />
        <button class="dsp-close" type="button" title="Close settings" aria-label="Close settings">×</button>
      </div>
      <div class="dsp-tabs" role="tablist" aria-label="Settings">
        <button type="button" role="tab" id="dsp-tab-overlay" aria-controls="dsp-overlay" aria-selected="true">Overlay</button>
        <button type="button" role="tab" id="dsp-tab-motion" aria-controls="dsp-motion" aria-selected="false" tabindex="-1">Motion</button>
        <button type="button" role="tab" id="dsp-tab-chat" aria-controls="dsp-chat" aria-selected="false" tabindex="-1">Chat</button>
        <button type="button" role="tab" id="dsp-tab-more" aria-controls="dsp-more" aria-selected="false" tabindex="-1">More</button>
      </div>
      <div class="dsp-body">
        <section role="tabpanel" id="dsp-overlay" aria-labelledby="dsp-tab-overlay">
          <aside class="dsp-prompt" data-release-prompt hidden>
            <strong data-release-prompt-title></strong>
            <button class="dsp-link" type="button" data-action="show-whats-new">See what's new</button>
            <button class="dsp-close" type="button" data-action="dismiss-whats-new" aria-label="Dismiss release notes">×</button>
          </aside>
          <aside class="dsp-prompt" data-translation-prompt hidden>
            <strong>Help improve this translation</strong>
            <button class="dsp-link" type="button" data-action="open-translation-feedback">Suggest a correction</button>
            <button class="dsp-close" type="button" data-action="dismiss-translation-feedback" aria-label="Dismiss translation request">×</button>
          </aside>
          <aside class="dsp-prompt" data-feedback-prompt hidden>
            <strong>How is Danmaku working for you?</strong>
            <div class="dsp-feedback-actions">
              <button class="dsp-link" type="button" data-action="open-review">Rate extension</button>
              <button class="dsp-link" type="button" data-action="open-feedback">Send feedback</button>
            </div>
            <button class="dsp-close" type="button" data-action="dismiss-feedback" aria-label="Dismiss feedback request">×</button>
          </aside>

          <div class="dsp-section">
            <div class="dsp-row">
              ${caption('fontFamily', 'Font', 'Fonts are read from this device and never uploaded.')}
              <select id="dsp-fontFamily" data-setting="fontFamily" aria-describedby="dsp-font-status" disabled>
                <option value="system">Loading installed fonts…</option>
              </select>
            </div>
            <small class="dsp-hint" id="dsp-font-status" data-font-status>Reading fonts installed on this device…</small>
            <label class="dsp-range">
              <span>Text size</span>
              <input type="range" data-setting="fontSize" min="12" max="48" step="1" />
              <em data-display="fontSize" aria-hidden="true"></em>
            </label>
            <div class="dsp-range">
              ${caption('rows', 'Message rows', 'Each row carries one line of chat. If the guides turn red, make the chat area taller or use fewer rows.')}
              <input type="range" id="dsp-rows" data-setting="rows" min="1" max="${DANMAKU_CONSTANTS.LIMITS.maxRows}" step="1" />
              <em data-display="rows" aria-hidden="true"></em>
            </div>
            <label class="dsp-range">
              <span>Opacity</span>
              <input type="range" data-setting="opacity" min="0.1" max="1" step="0.05" />
              <em data-display="opacity" aria-hidden="true"></em>
            </label>
          </div>

          <div class="dsp-row">
            ${caption('placement', 'Placement', 'Hover over chat on the video. Drag the toolbar to move it or drag either edge to resize it.')}
            <button type="button" class="dsp-position" id="dsp-placement" data-action="placement" aria-controls="dsp-placement-controls" aria-expanded="false">
              <span class="dsp-position-icon" aria-hidden="true"></span>
              <span data-region-summary></span>
            </button>
          </div>
          <div id="dsp-placement-controls" hidden>
            <div class="dsp-presets" role="group" aria-label="Overlay placement presets">
              <button class="dsp-btn dsp-btn-sm" type="button" data-action="region-preset" data-preset="top">Top</button>
              <button class="dsp-btn dsp-btn-sm" type="button" data-action="region-preset" data-preset="middle">Middle</button>
              <button class="dsp-btn dsp-btn-sm" type="button" data-action="region-preset" data-preset="bottom">Bottom</button>
              <button class="dsp-btn dsp-btn-sm" type="button" data-action="region-preset" data-preset="full">Full</button>
            </div>
            <label class="dsp-range">
              <span>Top edge</span>
              <input type="range" data-setting="regionTop" min="0" max="95" step="1" />
              <em data-display="regionTop" aria-hidden="true"></em>
            </label>
            <label class="dsp-range">
              <span>Height</span>
              <input type="range" data-setting="regionHeight" min="5" max="100" step="1" />
              <em data-display="regionHeight" aria-hidden="true"></em>
            </label>
          </div>
          <label class="dsp-row">
            <span>Fullscreen only</span>
            <input type="checkbox" role="switch" data-setting="fullscreenOnly" />
          </label>
        </section>

        <section role="tabpanel" id="dsp-motion" aria-labelledby="dsp-tab-motion" hidden>
          <div class="dsp-motion-preview" role="group" aria-label="Speed preview">
            <div class="dsp-motion-track" aria-hidden="true"></div>
            <button type="button" aria-label="Pause preview"></button>
          </div>
          <div class="dsp-section">
            <div class="dsp-row">
              ${caption('animationMode', 'Style')}
              <select id="dsp-animationMode" data-setting="animationMode"></select>
            </div>
            <label class="dsp-range" data-motion-control="scroll">
              <span>Travel time</span>
              <input type="range" data-setting="duration" min="3" max="30" step="1" />
              <em data-display="duration" aria-hidden="true"></em>
            </label>
            <label class="dsp-range" data-motion-control="stationary">
              <span>On-screen time</span>
              <input type="range" data-setting="popFadeLifetime" min="1" max="15" step="0.5" />
              <em data-display="popFadeLifetime" aria-hidden="true"></em>
            </label>
            <div class="dsp-row">
              ${caption('dynamicMode', 'Adapt to busy chat', 'When chat gets busy, new messages appear more often and spend less time on screen.')}
              <input type="checkbox" role="switch" id="dsp-dynamicMode" data-setting="dynamicMode" />
            </div>
          </div>
          <label class="dsp-row">
            <span>Pause on hover</span>
            <input type="checkbox" role="switch" data-setting="pauseOnHover" />
          </label>
          <div class="dsp-row">
            ${caption('pauseOnVideoPause', 'Pause with VOD', 'Freeze the overlay when a VOD is paused')}
            <input type="checkbox" role="switch" id="dsp-pauseOnVideoPause" data-setting="pauseOnVideoPause" />
          </div>
        </section>

        <section role="tabpanel" id="dsp-chat" aria-labelledby="dsp-tab-chat" hidden>
          <div data-chat-settings>
            <div class="dsp-section">
              <label class="dsp-row">
                <span>Usernames</span>
                <select data-action="username-display" data-control="username-display">
                  <option value="all">Show for everyone</option>
                  <option value="favorites">Show for favorite chatters</option>
                  <option value="hidden">Hide usernames</option>
                </select>
              </label>
              <button type="button" class="dsp-row dsp-forward" data-username-settings data-action="edit-usernames" aria-controls="dsp-username-editor">
                <span>Animated usernames</span>
                <small data-effect-summary></small>
              </button>
              <label class="dsp-row" data-badge-settings>
                <span>Show badges</span>
                <input type="checkbox" role="switch" data-setting="showBadges" />
              </label>
              <div class="dsp-row">
                ${caption('showReplyContext', 'Show reply context', 'Include the replied-to user and a short quote')}
                <input id="dsp-showReplyContext" type="checkbox" role="switch" data-setting="showReplyContext" />
              </div>
              <div class="dsp-row">
                ${caption('quickChat', 'Write from the player', 'Press T while watching to write in chat without opening the sidebar. Press Enter to send, or with nothing typed to close.')}
                <input id="dsp-quickChat" type="checkbox" role="switch" data-setting="quickChat" />
              </div>
            </div>

            <div class="dsp-field-label">
              ${caption('highlightUsers', 'Favorite chatters', 'Choose the people and roles you want to prioritize when chat gets busy.')}
            </div>
            <input type="text" id="dsp-highlightUsers" data-setting="highlightUsers" placeholder="friend1, friend2" />
            <div class="dsp-badges" role="group" data-badge-chips aria-label="Badge roles"></div>
            <label class="dsp-field">
              <span>Highlight mentions of</span>
              <input type="text" data-setting="highlightUsername" placeholder="Your Twitch username" />
            </label>
          </div>

          <div id="dsp-username-editor" hidden>
            <div class="dsp-editor-heading">
              <button class="dsp-back" type="button" data-action="back-to-chat" aria-label="Back to Chat"></button>
              ${choiceHeading('usernameEffectStyle', 'Animated usernames')}
            </div>
            <div class="dsp-segmented" role="group" data-username-effect-styles aria-label="Animated usernames"></div>
            <div class="dsp-username-preview" aria-label="Username effect preview">
              <span class="dsp-preview-label" data-username-preview-label>Preview</span>
              <div class="dsp-username-preview-names" data-username-effect-preview></div>
            </div>
            <div class="dsp-row" data-effect-scope-settings>
              ${caption('usernameEffectScope', 'Show effects for')}
              <select id="dsp-usernameEffectScope" data-setting="usernameEffectScope" data-control="username-effect-scope"></select>
            </div>
            <div data-custom-effect-settings hidden>
              <div class="dsp-row">
                ${caption('usernameEffect', 'Effect')}
                <select id="dsp-usernameEffect" data-setting="usernameEffect" data-control="username-effect"></select>
              </div>
              <div class="dsp-row">
                ${caption('usernameEffectPalette', 'Color pairing')}
                <select id="dsp-usernameEffectPalette" data-setting="usernameEffectPalette" data-control="username-effect-palette"></select>
              </div>
            </div>
            <div data-signature-mix-settings hidden>
              <div class="dsp-mix">
                <fieldset>
                  <legend>${choiceHeading('signatureEffects', 'Effects')}</legend>
                  <div data-signature-effect-pool></div>
                </fieldset>
                <fieldset>
                  <legend>${choiceHeading('signaturePalettes', 'Color pairing')}</legend>
                  <div data-signature-palette-pool></div>
                </fieldset>
              </div>
              <button class="dsp-link" type="button" data-action="reset-signature-mix">Restore defaults</button>
            </div>
          </div>
        </section>

        <section role="tabpanel" id="dsp-more" aria-labelledby="dsp-tab-more" hidden>
          <div class="dsp-section">
            <div class="dsp-row">
              ${caption('renderer', 'Renderer')}
              <select id="dsp-renderer" data-setting="renderer"></select>
            </div>
            <p class="dsp-hint" data-renderer-status role="status" aria-live="polite"></p>
            <div class="dsp-range">
              ${caption('maxActiveMessages', 'Active messages', 'The most messages that can be visible at once. Lower this limit to reduce clutter.')}
              <input type="range" id="dsp-maxActiveMessages" data-setting="maxActiveMessages" min="1" max="${DANMAKU_CONSTANTS.LIMITS.maxActiveMessages}" step="1" />
              <em data-display="maxActiveMessages" aria-hidden="true"></em>
            </div>
            <div class="dsp-range">
              ${caption('maxMessagesPerSecond', 'Messages per second', 'How many new messages can appear each second. Busy chat can temporarily increase this rate.')}
              <input type="range" id="dsp-maxMessagesPerSecond" data-setting="maxMessagesPerSecond" min="1" max="${DANMAKU_CONSTANTS.LIMITS.maxMessagesPerSecond}" step="1" />
              <em data-display="maxMessagesPerSecond" aria-hidden="true"></em>
            </div>
            <div class="dsp-range">
              ${caption('maxMessageLength', 'Message length', 'Longer messages are shortened to this many characters.')}
              <input type="range" id="dsp-maxMessageLength" data-setting="maxMessageLength" min="20" max="500" step="10" />
              <em data-display="maxMessageLength" aria-hidden="true"></em>
            </div>
          </div>

          <details class="dsp-disclosure" data-release-notes>
            <summary>
              <span>What's new</span>
              <small class="dsp-summary-badge" data-release-badge hidden>New</small>
            </summary>
            <div class="dsp-disclosure-body">
              <strong class="dsp-release-heading" data-release-heading></strong>
              <ul class="dsp-release-list" data-release-list></ul>
              <button class="dsp-btn dsp-release-link" type="button" data-action="open-changelog">View full changelog</button>
            </div>
          </details>

          <details class="dsp-disclosure">
            <summary>Help &amp; feedback</summary>
            <div class="dsp-disclosure-body">
              <aside class="dsp-translation-callout" data-translation-callout hidden>
                <strong>Help improve this translation</strong>
                <p>This translation is new. If anything sounds incorrect or unnatural, please tell us.</p>
                <button class="dsp-btn" type="button" data-action="open-translation-feedback">Suggest a correction</button>
              </aside>
              <p class="dsp-hint">Get help, report a problem, or share an honest rating.</p>
              <div class="dsp-help-actions">
                <button class="dsp-btn" type="button" data-action="open-review">Rate extension</button>
                <button class="dsp-btn" type="button" data-action="open-feedback">Report a problem</button>
                <button class="dsp-btn" type="button" data-action="open-guide">Usage guide</button>
                <button class="dsp-btn" type="button" data-action="open-privacy">Privacy policy</button>
              </div>
            </div>
          </details>

          <details class="dsp-disclosure">
            <summary>Test &amp; diagnostics</summary>
            <div class="dsp-disclosure-body">
              <p class="dsp-diag-status" data-diag-status>No messages dropped recently.</p>
              <ul class="dsp-diag-list" data-diag-list></ul>
              <div class="dsp-preview-row">
                <button class="dsp-btn" type="button" data-action="mock-one">Send mock</button>
                <button class="dsp-btn" type="button" data-action="mock-burst">Burst ×10</button>
                <button class="dsp-btn" type="button" data-action="mock-spam">Stress test</button>
                <button class="dsp-btn" type="button" data-action="mock-highlight">Test favorites</button>
                <button class="dsp-btn" type="button" data-action="clear">Clear</button>
              </div>
              <label class="dsp-row">
                <span>Continuous mock messages</span>
                <input type="checkbox" role="switch" data-action="auto-mock" />
              </label>
            </div>
          </details>

          <button class="dsp-btn dsp-reset" type="button" data-action="reset">Reset to defaults</button>
        </section>
      </div>
    `;
  }

  attach() {
    document.body.appendChild(this.panel);
    this.help = new DanmakuTooltip();
    for (const button of this.panel.querySelectorAll('.dsp-info')) {
      const label = button.previousElementSibling.textContent;
      button.setAttribute('aria-label', settingsMessage('settingsInfo', `About ${label}`, [label]));
      this.help.bind(button, button.nextElementSibling);
    }
  }

  buildReleaseNotes() {
    if (!this.panel || typeof DANMAKU_RELEASE_NOTES === 'undefined') return;
    const version = DANMAKU_RELEASE_NOTES.currentVersion();
    const title = settingsMessage('newInVersion', `New in ${version}`, [version]);
    const promptTitle = this.panel.querySelector('[data-release-prompt-title]');
    const heading = this.panel.querySelector('[data-release-heading]');
    if (promptTitle) promptTitle.textContent = title;
    if (heading) heading.textContent = title;

    const list = this.panel.querySelector('[data-release-list]');
    if (!list) return;
    list.innerHTML = '';
    for (const item of DANMAKU_RELEASE_NOTES.ITEMS) {
      const li = document.createElement('li');
      li.textContent = settingsMessage(item.key, item.fallback);
      list.appendChild(li);
    }
  }

  configureTranslationFeedback() {
    const callout = this.panel?.querySelector('[data-translation-callout]');
    const prompt = this.panel?.querySelector('[data-translation-prompt]');
    if (!callout || !prompt || typeof DANMAKU_I18N === 'undefined') return;
    const locale = DANMAKU_I18N.getLocale().replaceAll('_', '-').toLowerCase();
    const supportedLocale = locale === 'ja' || locale.startsWith('ja-')
      ? 'ja'
      : locale === 'zh-cn' || locale === 'zh-hans'
        ? 'zh_CN'
        : locale === 'zh-tw' || locale === 'zh-hant'
          ? 'zh_TW'
          : null;
    this.translationFeedbackLocale = supportedLocale;
    callout.hidden = !supportedLocale;
    prompt.hidden = true;
  }

  showUsernameEditor(open, focus = true) {
    this.help.hide();
    this.editingUsernames = open;
    this.panel.querySelector('[data-chat-settings]').hidden = open;
    this.panel.querySelector('#dsp-username-editor').hidden = !open;
    this.panel.querySelector('.dsp-body').scrollTop = 0;
    if (open) this.resetUsernamePreview();
    if (focus) {
      const target = open ? '[data-action="back-to-chat"]' : '[data-username-settings]';
      this.panel.querySelector(target).focus({ preventScroll: true });
    }
  }

  selectTab(tab) {
    this.help.hide();
    this.busyHovered = false;
    if (this.editingUsernames) this.showUsernameEditor(false, false);
    for (const button of this.panel.querySelectorAll('[role="tab"]')) {
      const selected = button === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      this.panel.querySelector('#' + button.getAttribute('aria-controls')).hidden = !selected;
    }
    this.panel.querySelector('.dsp-body').scrollTop = 0;
    tab.focus({ preventScroll: true });
    if (tab.getAttribute('aria-controls') === 'dsp-motion') this.previewMotion();
  }

  bindEvents() {
    this.bindBusyPreview(this.panel.querySelector('#dsp-dynamicMode'));
    this.panel.querySelector('.dsp-header .dsp-close').addEventListener('click', () => this.close());
    const tabs = Array.from(this.panel.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => this.selectTab(tab));
      tab.addEventListener('keydown', (event) => {
        let next;
        switch (event.key) {
          case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
          case 'ArrowRight': next = (index + 1) % tabs.length; break;
          case 'Home': next = 0; break;
          case 'End': next = tabs.length - 1; break;
          default: return;
        }
        event.preventDefault();
        event.stopPropagation();
        this.selectTab(tabs[next]);
      });
    });
    this.panel.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // Let the browser cancel an open picker without leaving its settings page.
      if (event.target.tagName === 'OPTION') return;
      event.preventDefault();
      event.stopPropagation();
      if (this.editingUsernames) this.showUsernameEditor(false);
      else this.close();
    });

    this.panel.querySelectorAll('[data-setting]').forEach((input) => {
      const event = input.type === 'checkbox' || input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(event, (e) => this.onInput(e));
    });

    this.panel.querySelectorAll('[data-action]').forEach((el) => {
      const action = el.getAttribute('data-action');
      const event = el.tagName === 'INPUT' || el.tagName === 'SELECT' ? 'change' : 'click';
      el.addEventListener(event, (e) => this.onAction(action, e));
    });

    this.panel.querySelectorAll('details').forEach((details) => {
      details.addEventListener('toggle', () => {
        if (!details.open) return;
        if (details.hasAttribute('data-release-notes')) this.dismissReleaseNotesPrompt();
        details.scrollIntoView({ block: 'nearest' });
      });
    });

    const handle = this.panel.querySelector('[data-drag-handle]');
    handle.addEventListener('mousedown', (e) => this.startDrag(e));
    document.addEventListener('mousemove', this._boundOnMouseMove);
    document.addEventListener('mouseup', this._boundOnMouseUp);

    document.addEventListener('fullscreenchange', this._boundOnFullscreen);
    document.addEventListener('webkitfullscreenchange', this._boundOnFullscreen);

    window.addEventListener('danmaku-renderer-status', this._boundRendererStatus);
    danmakuSettings.addListener(this._settingsListener);
  }

  loadValues() {
    if (!this.panel) return;
    this.updateRendererStatus();
    this.panel.querySelectorAll('[data-setting]').forEach((input) => {
      const key = input.getAttribute('data-setting');
      const value = danmakuSettings.get(key);
      if (key === 'regionTop' || key === 'regionHeight') {
        const other = key === 'regionTop' ? 'regionHeight' : 'regionTop';
        input.max = Math.round(100 - danmakuSettings.get(other));
        input.disabled = Number(input.max) === Number(input.min);
      }
      if (input.type === 'checkbox') {
        input.checked = !!value;
      } else if (input.type === 'text' && input === document.activeElement) {
        // Don't clobber the caret while the user is typing in a text field
      } else {
        input.value = value;
      }
      if (input.type === 'range') this.updateRange(input, key, value);
    });
    this.updateUsernameDisplayControl();
    this.updateTextEffectControl();
    this.updateAnimationControls();
    this.updateRegionPresetButtons();
    this.updateBadgeChips();
  }

  updateBadgeChips() {
    if (!this.panel) return;
    const selected = new Set(danmakuSettings.get('highlightBadges') || []);
    this.panel.querySelectorAll('[data-action="highlight-badge"]').forEach((btn) => {
      const role = btn.getAttribute('data-role');
      const active = selected.has(role);
      btn.classList.toggle('dsp-btn-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  onInput(e) {
    this.help.hide();
    const input = e.target;
    const key = input.getAttribute('data-setting');
    let value;
    if (input.type === 'checkbox') value = input.checked;
    else if (input.type === 'range' || input.type === 'number') value = parseFloat(input.value);
    else value = input.value;
    danmakuSettings.set(key, value);
  }

  updateRange(input, key, value) {
    const display = this.panel.querySelector(`[data-display="${key}"]`);
    if (key === 'opacity') display.textContent = `${Math.round(value * 100)}%`;
    else if (key === 'duration' || key === 'popFadeLifetime') display.textContent = `${value}s`;
    else if (key === 'fontSize') display.textContent = `${value}px`;
    else if (key === 'regionTop' || key === 'regionHeight') display.textContent = `${Math.round(value)}%`;
    else display.textContent = value;
    const progress = (input.valueAsNumber - input.min) / Math.max(1, input.max - input.min);
    input.style.setProperty('--dsp-progress', `${progress * 100}%`);
    input.setAttribute('aria-valuetext', display.textContent);
  }

  updateRendererStatus() {
    const status = this.panel?.querySelector('[data-renderer-status]');
    if (!status) return;
    const snapshot = this.rendererStatus;
    const effective = snapshot?.effective === 'webgpu' ? 'webgpu' : 'dom';
    const label = settingsText(effective === 'webgpu' ? 'Active renderer: WebGPU' : 'Active renderer: DOM');
    const reason = snapshot?.reason || (!snapshot && ['auto', 'webgpu'].includes(danmakuSettings.get('renderer'))
      ? 'Preparing GPU renderer'
      : '');
    status.textContent = reason ? `${label} — ${settingsText(reason)}` : label;
  }

  updateAnimationControls() {
    if (!this.panel) return;
    const mode = danmakuSettings.get('animationMode');
    const stationary = (DANMAKU_CONSTANTS.STATIONARY_MODES || []).includes(mode);
    this.panel.querySelectorAll('[data-motion-control="scroll"]').forEach((el) => {
      el.hidden = stationary;
    });
    this.panel.querySelectorAll('[data-motion-control="stationary"]').forEach((el) => {
      el.hidden = !stationary;
    });
    this.previewMotion(mode);
  }

  updateRegionPresetButtons() {
    if (!this.panel) return;
    const top = danmakuSettings.get('regionTop');
    const height = danmakuSettings.get('regionHeight');
    const icon = this.panel.querySelector('.dsp-position-icon');
    icon.style.setProperty('--dsp-region-top', `${top}%`);
    icon.style.setProperty('--dsp-region-height', `${height}%`);
    const summary = this.panel.querySelector('[data-region-summary]');
    if (summary) summary.textContent = `${Math.round(top)}–${Math.min(100, Math.round(top + height))}%`;
    this.panel.querySelectorAll('[data-action="region-preset"]').forEach((btn) => {
      const preset = DANMAKU_CONSTANTS.REGION_PRESETS[btn.getAttribute('data-preset')];
      const active = !!preset && preset.regionTop === top && preset.regionHeight === height;
      btn.classList.toggle('dsp-btn-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  updateUsernameDisplayControl() {
    if (!this.panel) return;
    const control = this.panel.querySelector('[data-control="username-display"]');
    if (!control) return;
    if (!danmakuSettings.get('showUsernames')) control.value = 'hidden';
    else if (danmakuSettings.get('showUsernamesFavoritesOnly')) control.value = 'favorites';
    else control.value = 'all';
  }

  updateTextEffectControl() {
    if (!this.panel) return;
    const usernamesHidden = !danmakuSettings.get('showUsernames');
    this.panel.querySelector('[data-username-settings]').hidden = usernamesHidden;
    this.panel.querySelector('[data-badge-settings]').hidden = usernamesHidden;
    if (usernamesHidden) {
      if (this.editingUsernames) {
        this.showUsernameEditor(false, false);
        this.panel.querySelector('[data-control="username-display"]').focus({ preventScroll: true });
      }
      return;
    }
    const style = danmakuSettings.get('usernameEffectStyle');
    this.panel.querySelectorAll('[data-action="username-effect-style"]').forEach((button) => {
      const active = button.getAttribute('data-value') === style;
      button.classList.toggle('dsp-btn-active', active);
      button.setAttribute('aria-pressed', String(active));
      if (active) this.panel.querySelector('[data-effect-summary]').textContent = button.textContent;
    });
    this.panel.querySelector('[data-custom-effect-settings]').hidden = style !== 'custom';
    this.panel.querySelector('[data-signature-mix-settings]').hidden = style !== 'signature';
    this.panel.querySelector('[data-effect-scope-settings]').hidden =
      style === 'original' || danmakuSettings.get('showUsernamesFavoritesOnly');

    this.updateSignatureMixControls();
    if (this.editingUsernames) this.resetUsernamePreview();
  }

  renderUsernameEffectPreview(override = {}) {
    const container = this.panel.querySelector('[data-username-effect-preview]');
    if (!container) return;
    container.innerHTML = '';
    const label = this.panel.querySelector('[data-username-preview-label]');
    if (label) {
      if (override.effect) {
        label.textContent = settingsMessage('effectPreview', `${override.label} effect`, [override.label]);
      } else if (override.palette) {
        label.textContent = settingsMessage('palettePreview', `${override.label} pairing`, [override.label]);
      } else {
        const preview = settingsText('Preview');
        label.textContent = override.style ? `${preview} · ${override.label}` : preview;
      }
    }
    const style = override.style || danmakuSettings.get('usernameEffectStyle');
    const examples = [
      { username: 'EmberFox', color: '#ff9f43' },
      { username: 'Iris', color: '#ff7ad9' },
      { username: 'Moonbeam', color: '#4ca6ff' },
    ];

    for (const example of examples) {
      const username = document.createElement('span');
      username.className = 'danmaku-username dsp-username-preview-name';
      username.textContent = example.username;
      username.style.color = example.color;
      username.style.setProperty('--danmaku-username-color', example.color);

      if (style !== 'original') {
        const effect = override.effect || (style === 'signature'
          ? DANMAKU_USERNAME_EFFECTS.resolveEffect(
              'signature',
              example.username,
              danmakuSettings.get('signatureEffectPool')
            )
          : danmakuSettings.get('usernameEffect'));
        const palette = override.palette || (style === 'signature'
          ? DANMAKU_USERNAME_EFFECTS.resolvePalette(
              'auto',
              example.username,
              danmakuSettings.get('signaturePalettePool')
            )
          : danmakuSettings.get('usernameEffectPalette'));
        DANMAKU_USERNAME_EFFECTS.decorateElement(username, {
          username: example.username,
          color: example.color,
          effect,
          palette,
        });
      }
      container.appendChild(username);
    }
  }

  updateSignatureMixControls() {
    if (!this.panel) return;
    const updatePool = (selector, setting, knownSetting) => {
      const selected = new Set(danmakuSettings.get(setting) || []);
      const known = new Set(danmakuSettings.get(knownSetting) || []);
      this.panel.querySelectorAll(selector).forEach((checkbox) => {
        const value = checkbox.getAttribute('data-value');
        checkbox.checked = selected.has(value);
        const badge = checkbox.parentElement?.querySelector('.dsp-new-badge');
        if (badge) badge.hidden = known.has(value);
      });
    };
    updatePool(
      '[data-action="signature-effect-toggle"]',
      'signatureEffectPool',
      'signatureKnownEffects'
    );
    updatePool(
      '[data-action="signature-palette-toggle"]',
      'signaturePalettePool',
      'signatureKnownPalettes'
    );
  }

  toggleSignaturePool(setting, knownSetting, value) {
    if (!value) return;
    const current = new Set(danmakuSettings.get(setting) || []);
    if (current.has(value)) {
      if (current.size === 1) {
        this.flashStatus('Keep at least one option');
        return false;
      }
      current.delete(value);
    } else {
      current.add(value);
    }
    const known = new Set(danmakuSettings.get(knownSetting) || []);
    known.add(value);
    danmakuSettings.setMany({
      [setting]: Array.from(current),
      [knownSetting]: Array.from(known),
    });
    return true;
  }

  onAction(action, e) {
    switch (action) {
      case 'placement': {
        const controls = this.panel.querySelector('#dsp-placement-controls');
        controls.hidden = !controls.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!controls.hidden));
        if (!controls.hidden) controls.scrollIntoView({ block: 'nearest' });
        break;
      }
      case 'edit-usernames':
        this.showUsernameEditor(true);
        break;
      case 'back-to-chat':
        this.showUsernameEditor(false);
        break;
      case 'mock-one':
        this.callbacks.onMockMessage?.();
        break;
      case 'mock-burst':
        for (let i = 0; i < 10; i++) {
          setTimeout(() => this.callbacks.onMockMessage?.(), i * 120);
        }
        break;
      case 'mock-spam': {
        const ok = this.callbacks.onMockSpam?.();
        if (ok === false) this.flashStatus('Open a stream to test dynamic mode');
        break;
      }
      case 'mock-highlight': {
        const result = this.callbacks.onMockHighlight?.();
        if (result === false) this.flashStatus('Open a stream to test highlights');
        else if (result === 0) this.flashStatus('Enable a badge role or add a username first');
        break;
      }
      case 'clear':
        this.callbacks.onClearMessages?.();
        break;
      case 'auto-mock':
        this.autoMockOn = e.target.checked;
        this.callbacks.onAutoMock?.(this.autoMockOn);
        break;
      case 'username-display': {
        const value = e.target.value;
        danmakuSettings.setMany({
          showUsernames: value !== 'hidden',
          showUsernamesFavoritesOnly: value === 'favorites',
        });
        break;
      }
      case 'username-effect-style':
        danmakuSettings.set(
          'usernameEffectStyle',
          e.currentTarget.getAttribute('data-value')
        );
        break;
      case 'region-preset': {
        const preset = e.currentTarget.getAttribute('data-preset');
        const values = DANMAKU_CONSTANTS.REGION_PRESETS[preset];
        if (values) danmakuSettings.setMany(values);
        break;
      }
      case 'highlight-badge': {
        const role = e.currentTarget.getAttribute('data-role');
        if (!role) break;
        const current = new Set(danmakuSettings.get('highlightBadges') || []);
        if (current.has(role)) current.delete(role);
        else current.add(role);
        danmakuSettings.set('highlightBadges', Array.from(current));
        this.updateBadgeChips();
        break;
      }
      case 'signature-effect-toggle': {
        const changed = this.toggleSignaturePool(
          'signatureEffectPool',
          'signatureKnownEffects',
          e.currentTarget.getAttribute('data-value')
        );
        if (!changed) e.currentTarget.checked = true;
        break;
      }
      case 'signature-palette-toggle': {
        const changed = this.toggleSignaturePool(
          'signaturePalettePool',
          'signatureKnownPalettes',
          e.currentTarget.getAttribute('data-value')
        );
        if (!changed) e.currentTarget.checked = true;
        break;
      }
      case 'reset-signature-mix':
        danmakuSettings.setMany({
          signatureEffectPool: DANMAKU_CONSTANTS.DEFAULTS.signatureEffectPool,
          signaturePalettePool: DANMAKU_CONSTANTS.DEFAULTS.signaturePalettePool,
          signatureKnownEffects: DANMAKU_CONSTANTS.DEFAULTS.signatureKnownEffects,
          signatureKnownPalettes: DANMAKU_CONSTANTS.DEFAULTS.signatureKnownPalettes,
        });
        this.flashStatus('Personalization restored');
        break;
      case 'reset':
        this.reset();
        break;
      case 'open-review':
        this.dismissFeedbackPrompt();
        this.callbacks.onOpenReview?.();
        break;
      case 'open-feedback':
        this.dismissFeedbackPrompt();
        this.callbacks.onOpenFeedback?.();
        break;
      case 'open-guide':
        this.callbacks.onOpenGuide?.();
        break;
      case 'open-privacy':
        this.callbacks.onOpenPrivacy?.();
        break;
      case 'open-changelog':
        this.callbacks.onOpenChangelog?.();
        break;
      case 'open-translation-feedback':
        if (this.translationFeedbackLocale) {
          this.dismissTranslationFeedbackPrompt();
          this.callbacks.onOpenTranslationFeedback?.(this.translationFeedbackLocale);
        }
        break;
      case 'dismiss-translation-feedback':
        this.dismissTranslationFeedbackPrompt();
        break;
      case 'dismiss-feedback':
        this.dismissFeedbackPrompt();
        break;
      case 'show-whats-new':
        this.showReleaseNotes();
        break;
      case 'dismiss-whats-new':
        this.dismissReleaseNotesPrompt();
        break;
    }
  }

  async updateReleaseNotesPrompt() {
    const prompt = this.panel?.querySelector('[data-release-prompt]');
    const badge = this.panel?.querySelector('[data-release-badge]');
    if (!prompt || typeof DANMAKU_RELEASE_NOTES === 'undefined') return;
    try {
      const show = await DANMAKU_RELEASE_NOTES.shouldShow();
      prompt.hidden = !show;
      if (badge) badge.hidden = !show;
    } catch (error) {
      prompt.hidden = true;
      if (badge) badge.hidden = true;
    }
  }

  async updateTranslationFeedbackPrompt() {
    const prompt = this.panel?.querySelector('[data-translation-prompt]');
    if (!prompt || !this.translationFeedbackLocale
        || typeof DANMAKU_TRANSLATION_FEEDBACK === 'undefined') {
      if (prompt) prompt.hidden = true;
      return;
    }
    try {
      prompt.hidden = await DANMAKU_TRANSLATION_FEEDBACK.hasSeen(
        this.translationFeedbackLocale
      );
    } catch (error) {
      prompt.hidden = true;
    }
  }

  hidePrompt(selector) {
    const prompt = this.panel?.querySelector(selector);
    if (!prompt) return;
    if (prompt.matches(':focus-within')) {
      this.panel.querySelector('[role="tab"][aria-selected="true"]').focus({ preventScroll: true });
    }
    prompt.hidden = true;
  }

  dismissTranslationFeedbackPrompt() {
    this.hidePrompt('[data-translation-prompt]');
    if (this.translationFeedbackLocale
        && typeof DANMAKU_TRANSLATION_FEEDBACK !== 'undefined') {
      DANMAKU_TRANSLATION_FEEDBACK.markSeen(this.translationFeedbackLocale).catch(() => {});
    }
  }

  dismissReleaseNotesPrompt() {
    this.hidePrompt('[data-release-prompt]');
    const badge = this.panel?.querySelector('[data-release-badge]');
    if (badge) badge.hidden = true;
    if (typeof DANMAKU_RELEASE_NOTES !== 'undefined') {
      DANMAKU_RELEASE_NOTES.dismiss().catch(() => {});
    }
  }

  showReleaseNotes() {
    const details = this.panel?.querySelector('[data-release-notes]');
    if (details) {
      this.selectTab(this.panel.querySelector('#dsp-tab-more'));
      details.open = true;
      details.querySelector('summary').focus();
    }
  }

  async updateFeedbackPrompt() {
    const prompt = this.panel?.querySelector('[data-feedback-prompt]');
    if (!prompt) return;
    try {
      prompt.hidden = !(await DANMAKU_ENGAGEMENT.shouldShowReviewPrompt());
    } catch (error) {
      prompt.hidden = true;
    }
  }

  dismissFeedbackPrompt() {
    this.hidePrompt('[data-feedback-prompt]');
    DANMAKU_ENGAGEMENT.dismissReviewPrompt().catch(() => {});
  }

  async reset() {
    danmakuSettings.setMany(DANMAKU_CONSTANTS.DEFAULTS);
    await danmakuSettings.save();
    this.loadValues();
    this.flashStatus('Reset to defaults');
  }

  flashStatus(text) {
    const status = this.panel.querySelector('[data-status]');
    if (!status) return;
    if (this._savedFlashTimer) clearTimeout(this._savedFlashTimer);
    status.classList.toggle('dsp-notice', text !== 'Saved');
    status.textContent = settingsText(text);
    if (this._statusTimer) clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => {
      status.textContent = '';
    }, 1500);
  }

  toggle() {
    this.opened ? this.close() : this.open();
  }

  open() {
    if (!this.opened) this.opener = document.activeElement;
    this.handleFullscreenChange();
    this.panel.style.display = 'flex';
    this.opened = true;
    this.previewMotion();
    this.panel.querySelector('[role="tab"][aria-selected="true"]').focus({ preventScroll: true });
    this.updateTranslationFeedbackPrompt();
    this.updateReleaseNotesPrompt();
    this.updateFeedbackPrompt();
    this.updateDiagnostics();
    if (this._statsPollId === null) {
      this._statsPollId = setInterval(() => this.updateDiagnostics(), 1000);
    }
  }

  close() {
    this.endDrag();
    this.busyHovered = false;
    this.help.hide();
    if (this.editingUsernames) this.showUsernameEditor(false, false);
    this.panel.style.display = 'none';
    this.opened = false;
    this.opener?.focus({ preventScroll: true });
    this.opener = null;
    if (this._statsPollId !== null) {
      clearInterval(this._statsPollId);
      this._statsPollId = null;
    }
  }

  updateDiagnostics() {
    if (!this.panel) return;
    const status = this.panel.querySelector('[data-diag-status]');
    const list = this.panel.querySelector('[data-diag-list]');
    if (!status || !list) return;

    const stats = this.getStats();
    if (!stats) {
      status.textContent = settingsText('No stream attached.');
      list.innerHTML = '';
      return;
    }

    const { recent } = stats;
    if (recent.total === 0) {
      status.textContent = settingsText('No messages dropped in the last 10 s.');
      list.innerHTML = '';
      return;
    }

    status.textContent = recent.total === 1
      ? settingsMessage('diagnosticsDroppedOne', '1 message dropped in the last 10 s:')
      : settingsMessage(
          'diagnosticsDroppedMany',
          `${recent.total} messages dropped in the last 10 s:`,
          [String(recent.total)]
        );
    const reasons = [
      {
        key: 'queue',
        label: 'Rate limit',
        hint: 'Chat is arriving faster than the renderer drains it. Raise "Max msgs/sec".',
      },
      {
        key: 'lane',
        label: 'Lane saturation',
        hint: 'All rows are busy. Add rows or lower "Duration".',
      },
      {
        key: 'active',
        label: 'Active message cap',
        hint: 'Internal ceiling reached; usually only on wide players with long durations.',
      },
    ];

    list.innerHTML = '';
    for (const r of reasons.filter((r) => recent[r.key] > 0).sort((a, b) => recent[b.key] - recent[a.key])) {
      const li = document.createElement('li');
      const label = document.createElement('strong');
      label.textContent = settingsMessage(
        'diagnosticsReasonCount',
        `${settingsText(r.label)} ×${recent[r.key]}`,
        [settingsText(r.label), String(recent[r.key])]
      );
      const hint = document.createElement('span');
      hint.textContent = settingsMessage(
        'diagnosticsHint',
        ` — ${settingsText(r.hint)}`,
        [settingsText(r.hint)]
      );
      li.appendChild(label);
      li.appendChild(hint);
      list.appendChild(li);
    }
  }

  startDrag(e) {
    if (e.button !== 0) return;
    if (e.target.closest('button, input')) return;
    const rect = this.panel.getBoundingClientRect();
    this.dragState = {
      startX: e.clientX,
      startY: e.clientY,
      origLeft: rect.left,
      origTop: rect.top,
      width: rect.width,
      height: rect.height,
    };
    this.panel.classList.add('dsp-dragging');
    e.preventDefault();
  }

  onDrag(e) {
    if (!this.dragState) return;
    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;
    const maxLeft = window.innerWidth - this.dragState.width;
    const maxTop = window.innerHeight - this.dragState.height - 8;
    const left = Math.max(0, Math.min(maxLeft, this.dragState.origLeft + dx));
    const top = Math.max(0, Math.min(maxTop, this.dragState.origTop + dy));
    this.panel.style.setProperty('--dsp-left', `${left}px`);
    this.panel.style.setProperty('--dsp-top', `${top}px`);
  }

  endDrag() {
    if (!this.dragState) return;
    this.dragState = null;
    this.panel.classList.remove('dsp-dragging');
  }

  handleFullscreenChange() {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    const target = fsEl || document.body;
    if (this.panel && this.panel.parentNode !== target) {
      this.help?.hide();
      target.appendChild(this.panel);
    }
  }

  destroy() {
    this.motionPreview?.destroy();
    window.removeEventListener('danmaku-renderer-status', this._boundRendererStatus);
    danmakuSettings.removeListener(this._settingsListener);
    document.removeEventListener('mousemove', this._boundOnMouseMove);
    document.removeEventListener('mouseup', this._boundOnMouseUp);
    document.removeEventListener('fullscreenchange', this._boundOnFullscreen);
    document.removeEventListener('webkitfullscreenchange', this._boundOnFullscreen);
    if (this._statusTimer) clearTimeout(this._statusTimer);
    if (this._savedFlashTimer) clearTimeout(this._savedFlashTimer);
    if (this._statsPollId !== null) {
      clearInterval(this._statsPollId);
      this._statsPollId = null;
    }
    this.help?.hide();
    if (this.panel) this.panel.remove();
    this.panel = null;
  }
}
