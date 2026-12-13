const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

test('welcome page teaches both ways to open settings', () => {
  const html = fs.readFileSync(
    new URL('../src/onboarding/welcome.html', `file://${__filename}`),
    'utf8'
  );

  assert.match(html, /Open settings anytime/);
  assert.match(html, /From Chrome/);
  assert.match(html, /click the Danmaku extension icon/);
  assert.match(html, /From the Twitch player/);
  assert.match(html, /Right-click the Danmaku button/);
});

function createSettingsPanel() {
  const source = fs.readFileSync(
    new URL('../src/content/settings-panel.js', `file://${__filename}`),
    'utf8'
  );
  const context = {
    console,
    setTimeout,
    clearTimeout,
    DANMAKU_CONSTANTS: { LIMITS: {maxRows:48,maxActiveMessages:300,maxMessagesPerSecond:120} },
  };
  vm.runInNewContext(`${source}\nglobalThis.Panel = DanmakuSettingsPanel;`, context);
  return new context.Panel();
}

test('switching settings tabs moves focus, resets scroll and closes open help', () => {
  const panel = createSettingsPanel();
  let focused;
  const targets = { '.dsp-body': { scrollTop: 90 } };
  const tabs = ['overlay', 'motion', 'chat', 'more'].map((name) => {
    const id = 'dsp-' + name;
    targets['#' + id] = { hidden: name !== 'overlay' };
    return {
      getAttribute: (key) => key === 'aria-controls' ? id : null,
      setAttribute(key, value) { this[key] = value; },
      focus() { focused = this; },
    };
  });
  panel.panel = {
    querySelector: (selector) => targets[selector],
    querySelectorAll: (selector) => selector === '[role="tab"]' ? tabs : [],
  };
  let helpClosed = false;
  panel.help = { hide() { helpClosed = true; } };

  panel.selectTab(tabs[2]);

  assert.equal(focused, tabs[2]);
  assert.deepEqual(tabs.map(tab => tab.tabIndex), [-1, -1, 0, -1]);
  assert.deepEqual(tabs.map(tab => tab['aria-selected']), ['false', 'false', 'true', 'false']);
  assert.deepEqual(Object.keys(targets).filter(key => targets[key].hidden === false), ['#dsp-chat']);
  assert.equal(targets['.dsp-body'].scrollTop, 0);
  assert.equal(helpClosed, true);
});

test('Motion keeps automatic adaptation to a single switch alongside the speed preview', () => {
  const html = createSettingsPanel().template();
  const motion = html.match(/<section[^>]+id="dsp-motion"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(motion, /role="switch"[^>]+data-setting="dynamicMode"/);
  assert.match(motion, /aria-label="Speed preview"/);
  assert.equal(motion.match(/class="dsp-motion-track"/g).length, 1);
  const ranges = [...motion.matchAll(/type="range" data-setting="(\w+)"/g)];
  assert.deepEqual(ranges.map(match => match[1]), ['duration', 'popFadeLifetime']);
});

test('the username editor replaces Chat and returns focus to its opener', () => {
  const panel = createSettingsPanel();
  let focused;
  const chat = {};
  const editor = {};
  const body = { scrollTop: 110 };
  const targets = {
    '[data-chat-settings]': chat,
    '#dsp-username-editor': editor,
    '.dsp-body': body,
    '[data-action="back-to-chat"]': { focus() { focused = 'back'; } },
    '[data-username-settings]': { focus() { focused = 'opener'; } },
  };
  panel.panel = { querySelector: (key) => targets[key] };
  panel.help = { hide() {} };
  panel.onAction('edit-usernames');
  assert.equal(chat.hidden, true);
  assert.equal(editor.hidden, false);
  assert.equal(body.scrollTop, 0);
  assert.equal(focused, 'back');
  panel.onAction('back-to-chat');
  assert.equal(editor.hidden, true);
  assert.equal(chat.hidden, false);
  assert.equal(focused, 'opener');
});

test('settings keeps timed prompts above overlay controls and permanent help in More', () => {
  const html = createSettingsPanel().template();

  const overlay = html.match(/<section[^>]+id="dsp-overlay"[^>]*>([\s\S]*?)<\/section>/)[1];
  const more = html.match(/<section[^>]+id="dsp-more"[^>]*>([\s\S]*?)<\/section>/)[1];

  for (const prompt of ['data-feedback-prompt', 'data-translation-prompt', 'data-release-prompt']) {
    assert.ok(overlay.includes(prompt));
    assert.ok(overlay.indexOf(prompt) < overlay.indexOf('data-setting="fontFamily"'));
  }
  assert.match(overlay, /How is Danmaku working for you\?/);
  assert.match(more, /Help &amp; feedback/);
  assert.match(more, /Test &amp; diagnostics/);
  assert.match(more, /Rate extension/);
  assert.match(more, /Report a problem/);
  assert.match(more, /Usage guide/);
  assert.match(more, /Privacy policy/);
  assert.match(more, /View full changelog/);
  assert.match(more, /data-translation-callout/);
  assert.match(more, /Suggest a correction/);
});

test('translation feedback callout only appears for supported localized interfaces', () => {
  const source = fs.readFileSync(
    new URL('../src/content/settings-panel.js', `file://${__filename}`),
    'utf8'
  );
  let locale = 'en-US';
  let seen = false;
  const context = {
    console,
    setTimeout,
    clearTimeout,
    DANMAKU_CONSTANTS: { LIMITS: {maxRows:48,maxActiveMessages:300,maxMessagesPerSecond:120} },
    DANMAKU_I18N: {
      getLocale: () => locale,
      text: (value) => value,
      t: (_key, fallback) => fallback,
    },
    DANMAKU_TRANSLATION_FEEDBACK: {
      hasSeen: async () => seen,
      markSeen: async () => { seen = true; },
    },
  };
  vm.runInNewContext(`${source}\nglobalThis.Panel = DanmakuSettingsPanel;`, context);
  const panel = new context.Panel();
  const callout = { hidden: false };
  const prompt = { hidden: false };
  panel.panel = {
    querySelector(selector) {
      if (selector === '[data-translation-callout]') return callout;
      if (selector === '[data-translation-prompt]') return prompt;
      return null;
    },
  };

  panel.configureTranslationFeedback();
  assert.equal(callout.hidden, true);
  assert.equal(prompt.hidden, true);
  assert.equal(panel.translationFeedbackLocale, null);

  locale = 'ja';
  panel.configureTranslationFeedback();
  assert.equal(callout.hidden, false);
  assert.equal(prompt.hidden, true);
  assert.equal(panel.translationFeedbackLocale, 'ja');

  locale = 'zh-CN';
  panel.configureTranslationFeedback();
  assert.equal(callout.hidden, false);
  assert.equal(panel.translationFeedbackLocale, 'zh_CN');

  locale = 'fr';
  panel.configureTranslationFeedback();
  assert.equal(callout.hidden, true);
  assert.equal(prompt.hidden, true);
  assert.equal(panel.translationFeedbackLocale, null);
});

test('top translation prompt remains hidden after acknowledgement', async () => {
  const source = fs.readFileSync(
    new URL('../src/content/settings-panel.js', `file://${__filename}`),
    'utf8'
  );
  let seen = false;
  const context = {
    console,
    setTimeout,
    clearTimeout,
    DANMAKU_CONSTANTS: { LIMITS: {maxRows:48,maxActiveMessages:300,maxMessagesPerSecond:120} },
    DANMAKU_I18N: {
      getLocale: () => 'ja',
      text: (value) => value,
      t: (_key, fallback) => fallback,
    },
    DANMAKU_TRANSLATION_FEEDBACK: {
      hasSeen: async () => seen,
      markSeen: async () => { seen = true; },
    },
  };
  vm.runInNewContext(`${source}\nglobalThis.Panel = DanmakuSettingsPanel;`, context);
  const panel = new context.Panel();
  const callout = { hidden: true };
  const prompt = { hidden: true, matches: (selector) => selector === ':focus-within' };
  let tabFocused = false;
  panel.panel = {
    querySelector(selector) {
      if (selector === '[data-translation-callout]') return callout;
      if (selector === '[data-translation-prompt]') return prompt;
      if (selector === '[role="tab"][aria-selected="true"]') return { focus() { tabFocused = true; } };
      return null;
    },
  };

  panel.configureTranslationFeedback();
  await panel.updateTranslationFeedbackPrompt();
  assert.equal(prompt.hidden, false);

  panel.dismissTranslationFeedbackPrompt();
  await Promise.resolve();
  assert.equal(seen, true);
  assert.equal(tabFocused, true);
  await panel.updateTranslationFeedbackPrompt();
  assert.equal(prompt.hidden, true);
  assert.equal(callout.hidden, false);
});

test('translation issue form asks for current and suggested wording', () => {
  const form = fs.readFileSync(
    new URL('../.github/ISSUE_TEMPLATE/translation-feedback.yml', `file://${__filename}`),
    'utf8'
  );

  assert.match(form, /label: Current wording/);
  assert.match(form, /label: Suggested wording/);
  assert.match(form, /label: Where did you see the text\?/);
});
