// A miniature player. Use the overlay's keyframes, but keep samples out of
// the live message queue so previewing a speed can't affect chat pressure.
class DanmakuMotionPreview {
  constructor(root) {
    this.root = root;
    this.track = root.querySelector('.dsp-motion-track');
    this.button = root.querySelector('button');
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.followPreference = () => this.setPaused(this.reduced.matches);
    this.reduced.addEventListener('change', this.followPreference);
    this.followPreference();
    this.button.addEventListener('click', () => this.setPaused(!root.hasAttribute('data-paused')));

    this.addSample('Iris', DANMAKU_I18N.text('Nice catch!'));
    this.addSample('Nova', 'GG!');
    this.resize = new ResizeObserver(() => this.syncTiming());
    this.resize.observe(root);
  }

  addSample(name, text) {
    const sample = document.createElement('span');
    sample.className = 'danmaku-message';
    const content = document.createElement('span');
    const sender = document.createElement('span');
    sender.className = 'danmaku-username';
    sender.textContent = name + ': ';
    content.append(sender, text);
    sample.appendChild(content);
    this.track.appendChild(sample);
  }

  setPaused(paused) {
    this.root.toggleAttribute('data-paused', paused);
    this.button.setAttribute('aria-label', DANMAKU_I18N.text(paused ? 'Play preview' : 'Pause preview'));
  }

  update(mode, duration, busy = false) {
    this.duration = duration;
    this.root.toggleAttribute('data-busy', busy);
    if (mode !== this.mode) {
      this.mode = mode;
      this.root.toggleAttribute('data-stationary', DANMAKU_CONSTANTS.STATIONARY_MODES.includes(mode));
      for (const sample of this.track.children) {
        sample.className = `danmaku-message danmaku-message--${mode}`;
        sample.firstElementChild.classList.toggle('danmaku-drift-inner', mode === 'drift');
      }
    }
    this.syncTiming();
  }

  syncTiming() {
    // Hidden tabs have no layout or CSS animations. ResizeObserver runs
    // again when the panel becomes visible or the player changes size.
    const visible = this.root.clientWidth > 0;
    const player = visible ? document.getElementById('danmaku-overlay') : null;
    if (player !== this.player) {
      if (this.player) this.resize.unobserve(this.player);
      if (player) this.resize.observe(player);
      this.player = player;
    }
    if (!visible) return;
    const sample = this.track.firstElementChild;
    this.root.style.setProperty('--danmaku-font-family', player?.style.getPropertyValue('--danmaku-font-family') || '');
    let scale = 1;
    if (!this.root.hasAttribute('data-stationary')) {
      // Match the number of characters passing a point per second. Simply
      // crossing this narrow lane in the full travel time would be too slow.
      const aspect = player?.clientWidth && player.clientHeight ? player.clientWidth / player.clientHeight : 16 / 9;
      const fontSize = parseFloat(getComputedStyle(sample).fontSize);
      const playerWidth = aspect * DANMAKU_CONSTANTS.REFERENCE_PLAYER_HEIGHT * fontSize / danmakuSettings.get('fontSize');
      const width = sample.offsetWidth;
      scale = (this.track.clientWidth + width) / (playerWidth + width);
      this.root.style.setProperty('--dsp-sample-width', `${width}px`);
    }
    this.setDuration(scale * this.duration);
  }

  setDuration(seconds) {
    const previous = parseFloat(this.track.style.getPropertyValue('--dsp-cycle'));
    if (previous === seconds) return;
    // Preserve each sample's progress while dragging. The vertical wobble
    // runs on the inner span and keeps its own six-second cycle.
    if (previous) {
      for (const sample of this.track.children) {
        const animation = sample.getAnimations()[0];
        if (animation?.currentTime != null) animation.currentTime *= seconds / previous;
      }
    }
    this.track.style.setProperty('--dsp-cycle', `${seconds}s`);
  }

  destroy() {
    this.resize.disconnect();
    this.reduced.removeEventListener('change', this.followPreference);
  }
}
