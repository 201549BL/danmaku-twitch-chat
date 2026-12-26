// Runs the real extension (docs/extension/, synced from src/) on this page.
// Stands in for the few Chrome APIs the content scripts use, then loads the
// scripts in manifest order. The Twitch-only parts are skipped: this page
// feeds chat to the renderer itself (see script.js).

const EXTENSION_ROOT = "extension/";
const EXTENSION_ID = "bapmefpfibkpmbcokkbmgjcjphdnkhch";
const SKIPPED_SCRIPTS = new Set([
  "src/content/twitch-detector.js",
  "src/content/chat-observer.js",
  "src/content/quick-chat.js",
  "src/content/index.js",
]);
// The demo player is small next to a real one, so chat starts larger and
// denser than the extension's own defaults. Anything a visitor changes wins.
const DEMO_DEFAULTS = { fontSize: 36, rows: 5, regionHeight: 36 };
const WEB_FONTS = ["Arial", "Georgia", "Helvetica", "Trebuchet MS", "Verdana", "Courier New", "Times New Roman"];

function substitute(message, entry, substitutions) {
  const values = [].concat(substitutions ?? []).map(String);
  let text = message;
  for (const [name, { content }] of Object.entries(entry.placeholders ?? {})) {
    const value = content.replace(/\$(\d)/g, (_, index) => values[index - 1] ?? "");
    text = text.replaceAll(`$${name.toUpperCase()}$`, value);
  }
  return text;
}

function createChromeShim({ version, locale, messages }) {
  const storageKey = "danmaku-demo-storage";
  const listeners = new Set();
  const read = () => {
    try {
      const all = JSON.parse(localStorage.getItem(storageKey)) ?? {};
      return { ...all, danmakuSettings: { ...DEMO_DEFAULTS, ...all.danmakuSettings } };
    } catch {
      return { danmakuSettings: { ...DEMO_DEFAULTS } };
    }
  };

  return {
    runtime: {
      id: EXTENSION_ID,
      getURL: (path) => new URL(EXTENSION_ROOT + path.replace(/^\//, ""), document.baseURI).href,
      getManifest: () => ({ version }),
      onMessage: { addListener() {} },
      async sendMessage(message) {
        if (message?.action === "get-font-list") return { fonts: WEB_FONTS };
        if (message?.action === "open-external-link") window.open(message.url, "_blank", "noopener");
        return undefined;
      },
    },
    storage: {
      local: {
        async get(keys) {
          const all = read();
          if (keys == null) return all;
          return Object.fromEntries([].concat(keys).filter((key) => key in all).map((key) => [key, all[key]]));
        },
        async set(items) {
          const all = read();
          const changes = {};
          for (const [key, value] of Object.entries(items)) {
            changes[key] = { oldValue: all[key], newValue: value };
            all[key] = value;
          }
          try {
            localStorage.setItem(storageKey, JSON.stringify(all));
          } catch {
            // Settings still apply for this visit.
          }
          listeners.forEach((listener) => listener(changes, "local"));
        },
      },
      onChanged: {
        addListener: (listener) => listeners.add(listener),
        removeListener: (listener) => listeners.delete(listener),
      },
    },
    i18n: {
      getUILanguage: () => locale.replace("_", "-"),
      getMessage(key, substitutions) {
        const entry = messages[key];
        return entry ? substitute(entry.message, entry, substitutions) : "";
      },
    },
  };
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.append(script);
  });
}

async function loadExtension(locale) {
  const extensionLocale = { ja: "ja" }[locale] ?? "en";
  const [manifest, messages] = await Promise.all([
    fetch(`${EXTENSION_ROOT}manifest.json`).then((response) => response.json()),
    fetch(`${EXTENSION_ROOT}_locales/${extensionLocale}/messages.json`).then((response) => response.json()),
  ]);
  window.chrome = createChromeShim({ version: manifest.version, locale: extensionLocale, messages });

  for (const href of manifest.css) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `${EXTENSION_ROOT}${href}?v=${manifest.version}`;
    document.head.append(link);
  }
  const scripts = manifest.js.filter((src) => !SKIPPED_SCRIPTS.has(src));
  await Promise.all(scripts.map((src) => loadScript(`${EXTENSION_ROOT}${src}?v=${manifest.version}`)));
  return manifest;
}
