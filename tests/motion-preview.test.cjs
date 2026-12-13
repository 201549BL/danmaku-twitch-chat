const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const path = require('node:path');

function preview() {
  const style = () => ({
    getPropertyValue(key) { return this[key]; },
    setProperty(key, value) { this[key] = value; },
  });
  const player = { clientWidth: 1280, clientHeight: 720, style: style() };
  const context = {
    document: { getElementById: () => player },
    getComputedStyle: () => ({ fontSize: '12px' }),
    danmakuSettings: { get: () => 24 },
    DANMAKU_CONSTANTS: { REFERENCE_PLAYER_HEIGHT: 720 },
  };
  const source = fs.readFileSync(path.join(__dirname, '../src/content/motion-preview.js'), 'utf8');
  const instance = vm.runInNewContext(source + '\nObject.create(DanmakuMotionPreview.prototype)', context);
  const animation = { currentTime: 0 };
  const sample = { offsetWidth: 80, getAnimations: () => [animation] };
  return Object.assign(instance, {
    track: { clientWidth: 200, style: style(), firstElementChild: sample, children: [sample] },
    animation, duration: 10, player,
    root: {
      clientWidth: 300, style: style(), hasAttribute: () => false,
      toggleAttribute(name, value) { this[name] = value; },
    },
  });
}

test('scrolling scales to the player and preserves the sample position as speed changes', () => {
  const p = preview();
  p.syncTiming();
  const cycle = () => parseFloat(p.track.style.getPropertyValue('--dsp-cycle'));
  // The 12px sample sees a 640px equivalent player, with 80px of text.
  assert.equal(cycle(), 10 * (200 + 80) / (640 + 80));
  p.animation.currentTime = cycle() * 500;
  p.duration = 5;
  p.syncTiming();
  const progress = p.animation.currentTime / (cycle() * 1000);
  assert.ok(Math.abs(progress - 0.5) < 1e-9);
});

test('stationary samples keep their full lifetimes', () => {
  const p = preview();
  p.root.hasAttribute = key => key === 'data-stationary';
  p.mode = 'slideUp';
  p.update('slideUp', 4);
  assert.equal(p.track.style.getPropertyValue('--dsp-cycle'), '4s');
  p.update('slideUp', 2.2, true);
  assert.equal(p.root['data-busy'], true);
  assert.equal(p.track.style.getPropertyValue('--dsp-cycle'), '2.2s');
  p.update('slideUp', 4);
  assert.equal(p.root['data-busy'], false);
});
