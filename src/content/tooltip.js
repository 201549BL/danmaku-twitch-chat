// Use the top layer so help can extend past the scrolling panel and the video.
class DanmakuTooltip {
  bind(button, tip, { pinOnClick = true, hoverTarget = button, group } = {}) {
    button.setAttribute('aria-describedby', tip.id);
    tip.setAttribute('role', 'tooltip');
    tip.popover = 'manual';

    const show = () => this.show(button, tip, group);
    const leave = () => {
      if (this.button === button && !this.pinned && !button.matches(':focus-visible')) {
        this.timer = setTimeout(() => this.hide(), 120);
      }
    };
    hoverTarget.addEventListener('mouseenter', () => {
      if (pinOnClick || this.button === button) show();
    });
    if (!pinOnClick) {
      // Changing views can put a choice under a stationary pointer. Wait for
      // real movement and a short pause before explaining a selectable item.
      let pending;
      hoverTarget.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch' || pending || this.button === button) return;
        if (this.tip) return show();
        pending = setTimeout(() => {
          if (hoverTarget.matches(':hover')) show();
        }, 240);
      });
      hoverTarget.addEventListener('pointerleave', () => {
        clearTimeout(pending);
        pending = null;
      });
      button.addEventListener('click', () => {
        clearTimeout(pending);
        this.hide();
      });
    }
    hoverTarget.addEventListener('mouseleave', leave);
    tip.addEventListener('mouseenter', () => clearTimeout(this.timer));
    tip.addEventListener('mouseleave', leave);
    tip.addEventListener('pointerdown', (event) => event.stopPropagation());
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) show();
    });
    button.addEventListener('blur', () => {
      if (this.button === button) this.hide();
    });
    if (!pinOnClick) return;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (this.button === button && this.pinned) return this.hide();
      show();
      this.pinned = true;
    });
  }

  show(button, tip, group) {
    clearTimeout(this.timer);
    if (this.button === button) return;
    this.hide();
    this.button = button;
    this.tip = tip;
    this.group = group;
    tip.showPopover();

    this.events = new AbortController();
    const options = { capture: true, signal: this.events.signal };
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      event.preventDefault();
      this.hide();
    }, options);
    document.addEventListener('pointerdown', (event) => {
      if (!button.contains(event.target) && !tip.contains(event.target)) this.hide();
    }, options);
    window.addEventListener('resize', () => this.position(), options);
    window.addEventListener('scroll', (event) => {
      // Twitch chat scrolls continuously, independently of the settings panel.
      if (event.target === document) return this.position();
      if (!event.target.contains?.(button)) return;
      const viewport = event.target.getBoundingClientRect();
      const anchor = button.getBoundingClientRect();
      if (anchor.bottom <= viewport.top || anchor.top >= viewport.bottom) this.hide();
      else this.position();
    }, options);
    this.position();
  }

  position() {
    const rect = this.button.getBoundingClientRect();
    if (!rect.width || rect.bottom <= 0 || rect.top >= window.innerHeight) return this.hide();
    const gap = 8;
    // Long comparison guides fit beside the dialog on wider screens.
    if (this.tip.childElementCount > 1) {
      const panel = this.button.closest('[role="dialog"]')?.getBoundingClientRect();
      const width = this.tip.offsetWidth;
      if (panel && (panel.left >= width + 2 * gap || window.innerWidth - panel.right >= width + 2 * gap)) {
        this.tip.style.maxHeight = window.innerHeight - 2 * gap + 'px';
        const left = panel.left >= width + 2 * gap ? panel.left - width - gap : panel.right + gap;
        const top = (rect.top + rect.bottom - this.tip.offsetHeight) / 2;
        this.tip.style.left = left + 'px';
        this.tip.style.top = Math.max(gap, Math.min(top, window.innerHeight - this.tip.offsetHeight - gap)) + 'px';
        return;
      }
    }
    // Keep neighboring options reachable while moving down a list.
    const group = this.group?.getBoundingClientRect();
    const bounds = group && group.top >= 0 && group.bottom <= window.innerHeight ? group : rect;
    const roomAbove = bounds.top - gap * 2;
    const roomBelow = window.innerHeight - bounds.bottom - gap * 2;
    this.tip.style.maxHeight = Math.max(roomAbove, roomBelow) + 'px';
    const { offsetWidth: width, offsetHeight: height } = this.tip;
    const left = rect.left + (rect.width - width) / 2;
    const below = roomAbove < height || (this.group && roomBelow >= height);
    const top = below ? bounds.bottom + gap : bounds.top - height - gap;
    this.tip.style.left = Math.max(gap, Math.min(left, window.innerWidth - width - gap)) + 'px';
    this.tip.style.top = Math.max(gap, Math.min(top, window.innerHeight - height - gap)) + 'px';
  }

  hide() {
    clearTimeout(this.timer);
    this.events?.abort();
    this.events = null;
    if (this.tip?.isConnected) this.tip.hidePopover();
    this.tip = null;
    this.button = null;
    this.group = null;
    this.pinned = false;
  }
}
