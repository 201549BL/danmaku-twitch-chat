const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function tooltip(options) {
  const document = new EventTarget();
  const window = Object.assign(new EventTarget(), { innerWidth: 320, innerHeight: 560 });
  const source = fs.readFileSync(new URL('../src/content/tooltip.js', `file://${__filename}`), 'utf8');
  const help = vm.runInNewContext(`${source}\nnew DanmakuTooltip()`, {
    document, window, AbortController, clearTimeout, setTimeout,
  });
  const button = Object.assign(new EventTarget(), {
    setAttribute(key, value) { this[key] = value; },
    matches: () => true,
    contains: (target) => target === button,
    getBoundingClientRect: () => ({ left: 290, width: 24, top: 10, bottom: 34 }),
  });
  const tip = Object.assign(new EventTarget(), {
    id: 'info', style: {}, offsetWidth: 240, offsetHeight: 80, isConnected: true,
    setAttribute(key, value) { this[key] = value; },
    contains: (target) => target === tip,
    showPopover() { this.open = true; },
    hidePopover() { this.open = false; },
  });
  help.bind(button, tip, options);
  return { button, tip, document, window };
}

test('help is linked to its trigger, stays inside the viewport and consumes Escape only while open', () => {
  const { button, tip, document } = tooltip();
  assert.equal(button['aria-describedby'], tip.id);
  assert.equal(tip.role, 'tooltip');
  button.dispatchEvent(new Event('focus'));
  assert.ok(tip.open);
  assert.equal(tip.style.top, '42px');
  assert.equal(tip.style.left, '72px');
  const escape = () => Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });
  assert.equal(document.dispatchEvent(escape()), false);
  assert.equal(tip.open, false);
  assert.equal(document.dispatchEvent(escape()), true);
});

test('clicking after hover pins help until a second click or outside press', () => {
  const { button, tip, document } = tooltip();
  button.dispatchEvent(new Event('mouseenter'));
  assert.ok(tip.open);
  button.dispatchEvent(new Event('click'));
  assert.ok(tip.open);
  button.dispatchEvent(new Event('click'));
  assert.equal(tip.open, false);
  button.dispatchEvent(new Event('click'));
  assert.ok(tip.open);
  document.dispatchEvent(new Event('pointerdown'));
  assert.equal(tip.open, false);
});

test('keyboard focus explains a choice and activation still selects it in one click', () => {
  const { button, tip } = tooltip({ pinOnClick: false });
  let selections = 0;
  button.addEventListener('click', () => selections++);
  button.dispatchEvent(new Event('focus'));
  assert.ok(tip.open);
  assert.equal(selections, 0);
  assert.ok(button.dispatchEvent(new Event('click', { cancelable: true })));
  assert.equal(selections, 1);
  assert.equal(tip.open, false);
});

test('a choice waits for mouse movement over its label and keeps the whole group clear', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const label = Object.assign(new EventTarget(), { matches: () => true });
  const group = { getBoundingClientRect: () => ({ top: 5, bottom: 155 }) };
  const { tip } = tooltip({ pinOnClick: false, hoverTarget: label, group });
  const move = (pointerType) => label.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType }));
  label.dispatchEvent(new Event('mouseenter'));
  move('touch');
  t.mock.timers.tick(500);
  assert.ok(!tip.open);
  move('mouse');
  label.dispatchEvent(new Event('pointerleave'));
  t.mock.timers.tick(500);
  assert.ok(!tip.open);
  move('mouse');
  t.mock.timers.tick(500);
  assert.ok(tip.open);
  assert.equal(tip.style.top, '163px');
});

test('comparison guides move out of the dialog when space allows', () => {
  const { button, tip, window } = tooltip();
  tip.childElementCount = 3;
  button.closest = () => ({
    getBoundingClientRect: () => ({ left: Math.max(0, window.innerWidth - 360), right: window.innerWidth }),
  });
  window.innerWidth = 640;
  button.dispatchEvent(new Event('mouseenter'));
  assert.equal(tip.style.left, '32px');
  window.innerWidth = 320;
  window.dispatchEvent(new Event('resize'));
  assert.equal(tip.style.left, '72px');
});
