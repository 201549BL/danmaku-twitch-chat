const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

function createHarness({ enabled = true, channel = 'somechannel', player = { contains: () => true } } = {}) {
  let now = 0;
  const timers = new Map();
  let nextId = 1;
  const context = {
    console,
    Date: { now: () => now },
    setTimeout: (callback, delay) => {
      timers.set(nextId, { callback, at: now + delay });
      return nextId++;
    },
    clearTimeout: (id) => timers.delete(id),
    window: { addEventListener() {}, removeEventListener() {}, focus() {} },
    document: { querySelector: () => player },
    danmakuSettings: { get: () => enabled, addListener() {}, removeListener() {} },
  };
  vm.runInNewContext(
    `${read('src/shared/constants.js')}\n${read('src/content/quick-chat.js')}\n` +
    'globalThis.QuickChat = DanmakuQuickChat; globalThis.constants = DANMAKU_CONSTANTS;',
    context
  );
  const chat = new context.QuickChat();
  const keyboard = [];
  context.navigator = {
    keyboard: {
      lock: async (keys) => { keyboard.push(`lock ${keys}`); },
      unlock: () => { keyboard.push('unlock'); },
    },
  };
  chat.channel = channel;
  return {
    chat,
    keyboard,
    document: context.document,
    constants: context.constants,
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...timers].filter(([, timer]) => timer.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].callback();
      }
      now = end;
    },
  };
}

function key(name, { control = null, ...rest } = {}) {
  return {
    key: name,
    target: { closest: () => control },
    prevented: false,
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() {},
    ...rest,
  };
}

// An open, loaded box whose draft the test controls.
function openBox(harness, draft) {
  const { chat } = harness;
  chat.isOpen = true;
  chat.ready = true;
  chat.notice = { hidden: true, textContent: '' };
  chat.isEmpty = () => draft.text === '';
  chat.hasPopup = () => false;
  chat.input = () => null;
  return chat;
}

test('quick chat is off by default', () => {
  assert.equal(createHarness().constants.DEFAULTS.quickChat, false);
});

test('T opens the box only when enabled, on a live channel, with a player', () => {
  assert.equal(createHarness().chat.shouldOpenFor(key('t')), true);
  assert.equal(createHarness().chat.shouldOpenFor(key('T')), true);
  assert.equal(createHarness().chat.shouldOpenFor(key('Enter')), false);
  assert.equal(createHarness({ enabled: false }).chat.shouldOpenFor(key('t')), false);
  assert.equal(createHarness({ channel: null }).chat.shouldOpenFor(key('t')), false);
  assert.equal(createHarness({ player: null }).chat.shouldOpenFor(key('t')), false);
});

// A focused element that matches any of the given selector parts.
const focused = (...parts) => ({ closest: (selector) => parts.some((part) => selector.split(', ').includes(part)) });

test('T is left alone with modifiers, while composing, and in text fields and dialogs', () => {
  const { chat } = createHarness();
  // Alt+T is Twitch's theatre mode.
  for (const extra of [{ altKey: true }, { shiftKey: true }, { metaKey: true }, { isComposing: true }, { repeat: true }]) {
    assert.equal(chat.shouldOpenFor(key('t', extra)), false);
  }
  for (const part of ['input', '[contenteditable="true"]', '[role="dialog"]']) {
    assert.equal(chat.shouldOpenFor({ ...key('t'), target: focused(part) }), false);
  }
  assert.equal(chat.shouldOpenFor({ ...key('t'), target: focused('button') }), true);
});

test('holding T to open the box does not type into the draft', () => {
  const harness = createHarness();
  const chat = openBox(harness, { text: '' });
  chat.openKeyHeld = true;
  const held = key('t', { repeat: true });
  chat.onFrameKeyDown(held);
  assert.equal(held.prevented, true);
  chat.onFrameKeyDown(key('t'));
  const typed = key('t', { repeat: true });
  chat.onFrameKeyDown(typed);
  assert.equal(typed.prevented, false);
});

test('the box loads before it is opened, once, and reloads if Twitch replaces the player', () => {
  const player = { contains: () => true };
  const { chat } = createHarness({ player });
  let loads = 0;
  chat.load = () => { loads++; chat.root = { remove() {} }; };
  chat.keepLoaded();
  chat.keepLoaded();
  assert.equal(loads, 1);
  player.contains = () => false;
  chat.keepLoaded();
  assert.equal(loads, 2);
});

test('nothing loads while the setting is off', () => {
  const { chat } = createHarness({ enabled: false });
  chat.load = () => assert.fail('loaded');
  chat.keepLoaded();
});

test('keys typed while the box loads do not reach the player', () => {
  const { chat } = createHarness();
  chat.isOpen = true;
  const event = key('m');
  chat.onKeyDown(event);
  assert.equal(event.prevented, true);
  assert.equal(chat.isOpen, true);
  chat.onKeyDown(key('Escape'));
  assert.equal(chat.isOpen, false);
});

test('Enter with nothing typed closes the box', () => {
  const harness = createHarness();
  const chat = openBox(harness, { text: '' });
  const event = key('Enter', { control: {} });
  chat.onFrameKeyDown(event);
  assert.equal(event.prevented, true);
  assert.equal(chat.isOpen, false);
});

test('the box closes once Twitch has taken the message', () => {
  const harness = createHarness();
  const draft = { text: 'hello' };
  const chat = openBox(harness, draft);
  const event = key('Enter', { control: {} });
  chat.onFrameKeyDown(event);
  assert.equal(event.prevented, false);
  harness.advance(200);
  assert.equal(chat.isOpen, true);
  draft.text = '';
  harness.advance(1000);
  assert.equal(chat.isOpen, false);
});

test('the box stays open when the draft is kept or Twitch refuses it', () => {
  const kept = createHarness();
  const keptChat = openBox(kept, { text: 'hello' });
  keptChat.onFrameKeyDown(key('Enter', { control: {} }));
  kept.advance(5000);
  assert.equal(keptChat.isOpen, true);

  const refused = createHarness();
  const draft = { text: 'hello' };
  const chat = openBox(refused, draft);
  chat.onFrameKeyDown(key('Enter', { control: {} }));
  draft.text = '';
  const line = { nodeType: 1, matches: () => true, textContent: 'This room is in slow mode.' };
  refused.advance(100);
  chat.onChatLines([{ addedNodes: [line] }]);
  refused.advance(1000);
  assert.equal(chat.isOpen, true);
  assert.equal(chat.notice.textContent, 'This room is in slow mode.');
});

test('room notices unrelated to a sent message are ignored', () => {
  const harness = createHarness();
  const chat = openBox(harness, { text: '' });
  chat.onChatLines([{ addedNodes: [{ nodeType: 1, matches: () => true, textContent: 'Welcome' }] }]);
  assert.equal(chat.notice.hidden, true);
});

test('Escape is taken from the browser only while the box is open in fullscreen', () => {
  const harness = createHarness();
  const chat = openBox(harness, { text: 'draft' });
  chat.lockEscape();
  assert.deepEqual(harness.keyboard, []);

  harness.document.fullscreenElement = {};
  chat.lockEscape();
  assert.deepEqual(harness.keyboard, ['lock Escape']);
  chat.onFrameKeyDown(key('Escape'));
  assert.equal(chat.isOpen, false);
  assert.deepEqual(harness.keyboard, ['lock Escape']);
  harness.advance(500);
  assert.deepEqual(harness.keyboard, ['lock Escape', 'unlock']);

  chat.isOpen = true;
  chat.lockEscape();
  chat.close();
  chat.unload();
  assert.equal(harness.keyboard.at(-1), 'unlock');
});

test('clicking the empty part of the frame closes the box, unless a menu is open', () => {
  const chat = openBox(createHarness(), { text: 'draft' });
  const doc = { documentElement: {}, body: {} };
  chat.document = () => doc;
  const click = (target) => {
    chat.onFramePointerDown({ target });
    assert.equal(chat.isOpen, true);
    chat.onFrameClick();
  };
  click({});
  assert.equal(chat.isOpen, true);
  chat.hasPopup = () => true;
  click(doc.documentElement);
  assert.equal(chat.isOpen, true);
  chat.hasPopup = () => false;
  click(doc.documentElement);
  assert.equal(chat.isOpen, false);
});

test('anything on screen above the input counts as an open menu', () => {
  const { chat } = createHarness();
  const box = { getBoundingClientRect: () => ({ left: 0, top: 400, width: 400 }) };
  const doc = { documentElement: {}, body: {}, querySelector: () => box };
  chat.document = () => doc;
  for (const [hit, expected] of [[null, false], [doc.documentElement, false], [doc.body, false], [{}, true]]) {
    doc.elementFromPoint = () => hit;
    assert.equal(chat.hasPopup(), expected);
  }
});
