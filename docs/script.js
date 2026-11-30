const translations = {
  en: {
    pageTitle: "Danmaku for Twitch",
    pageDescription: "Danmaku for Twitch puts chat on the video, so you can keep the stream fullscreen and still see every reaction.",
    channelLabel: "Twitch channel",
    channelPlaceholder: "Any channel",
    chatLabel: "Send a message",
    chatSend: "Chat",
    watch: "Watch",
    watchLive: "Watch {channel} live",
    chatPointer: "This is the stream's chat",
    sideChatTitle: "Stream chat",
    sideChatOn: "Danmaku is on: the same messages are scrolling across the video.",
    sideChatOff: "Danmaku is off, so chat only shows here. Turn it back on from the player bar.",
    sceneLabel: "A pretend fishing stream at dusk",
    twitchUnavailable: "couldn't reach Twitch",
    backToDemo: "Back to demo",
    tryLive: "Try it on a live Twitch channel:",
    alertSmallTitle: "New catch",
    alertSmallBody: "Bluegill · 0.3 kg",
    alertLegendTitle: "Legendary catch!",
    alertLegendBody: "Koi · 14.2 kg",
    offline: "{channel} is offline right now",
    settings: "Danmaku settings",
    mute: "Mute",
    unmute: "Unmute",
    volume: "Volume",
    quiet: "Chat is quiet here. Try a busier channel.",
    perSecond: "msg/s",
    fullscreen: "Fullscreen",
    tryHint: "The real extension, running over a pretend stream. Hover the chat on the video to bring up its toolbar: drag the toolbar to move the chat, or change rows and text size there.",
    helpLabel: "About this demo",
    title: "Go fullscreen. Keep the chat.",
    intro: "Danmaku is a Chrome extension that scrolls Twitch chat right over the video, on live streams and VODs.",
    install: "Add to Chrome",
    noteBusyTitle: "Busy chat stays readable",
    noteBusyBody: "When chat spikes, Dynamic mode speeds messages up instead of burying the stream. Watch for the speed tag in the corner.",
    notePeopleTitle: "The people you follow stand out",
    notePeopleBody: "Favorites, mods, replies and @mentions get their own look, so they don't get lost in the flow.",
    notePlaceTitle: "Put it where you want it",
    notePlaceBody: "Drag the toolbar on the chat to move it up or down the video. Pick a motion style and tune size, speed and opacity in the settings.",
    footerPrivacy: "Privacy",
    footerChangelog: "Changelog",
    footerSupport: "Support",
    footerTranslate: "Suggest a translation fix",
  },
  ja: {
    pageTitle: "Twitch用弾幕",
    pageDescription: "Twitchのチャットを動画の上に流します。全画面のままでも、みんなの反応を見逃しません。",
    channelLabel: "Twitchチャンネル",
    channelPlaceholder: "チャンネル名",
    chatLabel: "メッセージを送信",
    chatSend: "チャット",
    watch: "見る",
    watchLive: "{channel} をライブで見る",
    chatPointer: "これが配信のチャットです",
    sideChatTitle: "配信チャット",
    sideChatOn: "弾幕オン：同じメッセージが動画の上を流れています。",
    sideChatOff: "弾幕オフ：チャットはここだけに表示されます。プレイヤーのバーからオンに戻せます。",
    sceneLabel: "夕暮れの釣りデモ配信",
    twitchUnavailable: "Twitchに接続できませんでした",
    backToDemo: "デモに戻る",
    tryLive: "実際のTwitchチャンネルで試す：",
    alertSmallTitle: "釣れた！",
    alertSmallBody: "ブルーギル · 0.3 kg",
    alertLegendTitle: "伝説の大物！",
    alertLegendBody: "鯉 · 14.2 kg",
    offline: "{channel} は現在オフラインです",
    settings: "弾幕の設定",
    mute: "ミュート",
    unmute: "ミュート解除",
    volume: "音量",
    quiet: "このチャンネルはチャットが静かです。別のチャンネルを試してください。",
    perSecond: "件/秒",
    fullscreen: "全画面",
    tryHint: "実際の拡張機能が、デモ配信の上で動いています。動画の上のチャットにカーソルを合わせるとツールバーが出ます。ツールバーをドラッグして位置を変えたり、行数や文字サイズを変えたりできます。",
    helpLabel: "このデモについて",
    title: "全画面でも、チャットはそのまま。",
    intro: "DanmakuはTwitchのチャットを動画の上に流すChrome拡張機能です。ライブ配信でもアーカイブでも。",
    install: "Chromeに追加",
    noteBusyTitle: "チャットが速くても読みやすい",
    noteBusyBody: "チャットが急増すると、動的モードが流れる速さを上げ、配信が埋もれないようにします。右上の速度タグが目印です。",
    notePeopleTitle: "大切な人の発言が目立つ",
    notePeopleBody: "お気に入り、モデレーター、返信、@メンションは見た目が変わるので、流れの中でも見逃しません。",
    notePlaceTitle: "表示する場所を自由に",
    notePlaceBody: "チャットのツールバーをドラッグして、動画の上で表示位置を動かせます。動き方やサイズ、速さ、不透明度は設定で調整できます。",
    footerPrivacy: "プライバシー",
    footerChangelog: "更新履歴",
    footerSupport: "サポート",
    footerTranslate: "翻訳の修正を提案",
  },
};

let locale = "en";
const t = (key) => translations[locale][key] ?? translations.en[key];

function setLocale(next) {
  if (!translations[next]) return;
  locale = next;
  document.documentElement.lang = next;
  document.title = t("pageTitle");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("pageDescription"));

  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
  document.dispatchEvent(new Event("localechange"));
  document.querySelectorAll("[data-ja-only]").forEach((node) => {
    node.hidden = next !== "ja";
  });

  const toggle = document.querySelector("[data-locale-toggle]");
  if (toggle) {
    const other = next === "ja" ? "en" : "ja";
    toggle.textContent = other === "ja" ? "日本語" : "English";
    toggle.lang = other;
  }

  try {
    localStorage.setItem("danmaku-site-locale", next);
  } catch {
    // The switch still works for this visit.
  }
}

document.querySelector("[data-locale-toggle]")?.addEventListener("click", () => {
  setLocale(locale === "ja" ? "en" : "ja");
  location.reload();
});

let savedLocale = null;
try {
  savedLocale = localStorage.getItem("danmaku-site-locale");
} catch {
  // Fall back to the browser language.
}
setLocale(savedLocale || (navigator.language.startsWith("ja") ? "ja" : "en"));

/* Demo player: the real extension over a pretend stream, or a live Twitch
   channel when the visitor asks for one. */

const player = document.querySelector("[data-player]");
const surface = document.querySelector("[data-surface]");
const statusLine = document.querySelector("[data-status]");
const playPrompt = document.querySelector("[data-play-prompt]");
const muteButton = document.querySelector("[data-mute]");
const volumeInput = document.querySelector("[data-volume]");
const channelForm = document.querySelector("[data-channel-form]");
const streamAlert = document.querySelector("[data-stream-alert]");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

let channel = null;
let emotes = new Map();
let lastMessageAt = 0;
let arrivals = [];
let extension = null;

const sideChat = document.querySelector("[data-side-chat]");
const sideChatLog = document.querySelector("[data-side-chat-log]");
const sideChatShown = matchMedia("(min-width: 761px)");
const SIDE_CHAT_LINES = 40;

function deliver(message) {
  if (sideChatShown.matches) addSideChatLine(message);
  if (!extension || !danmakuSettings.get("enabled") || !extension.overlay.isReady()) return;
  extension.renderer.addMessage(message);
}

function addSideChatLine({ displayName, username, color, badges = [], segments = [], text, replyTo }) {
  const line = document.createElement("li");
  if (replyTo) {
    const reply = document.createElement("span");
    reply.className = "reply";
    reply.textContent = `↳ @${replyTo.username}: ${replyTo.quote ?? ""}`;
    line.append(reply);
  }
  for (const badge of badges) {
    const image = new Image();
    image.className = "badge";
    image.src = badge.src;
    image.alt = badge.alt ?? "";
    line.append(image);
  }
  const name = document.createElement("span");
  name.className = "name";
  name.style.color = color || "var(--accent)";
  name.textContent = displayName || username;
  line.append(name, ": ");
  for (const segment of segments.length ? segments : [{ type: "text", value: text }]) {
    if (segment.type === "image") {
      const image = new Image();
      image.src = segment.src;
      image.alt = image.title = segment.alt ?? "";
      line.append(image);
    } else {
      line.append(segment.value ?? "");
    }
  }
  sideChatLog.append(line);
  while (sideChatLog.childElementCount > SIDE_CHAT_LINES) sideChatLog.firstElementChild.remove();
}

function renderSideChatNote() {
  const on = danmakuSettings.get("enabled");
  sideChat.toggleAttribute("data-danmaku-on", on);
  document.querySelector("[data-side-chat-note]").textContent = t(on ? "sideChatOn" : "sideChatOff");
}

async function startExtension() {
  await loadExtension(locale);
  await danmakuSettings.load();

  const overlay = new DanmakuOverlay();
  overlay.init();
  const renderer = new DanmakuRenderer(overlay);
  renderer.init();
  const mockChat = new MockChatGenerator(deliver);

  const open = (url) => window.open(url, "_blank", "noopener");
  const settingsPanel = new DanmakuSettingsPanel({
    onMockMessage: () => mockChat.emitOne(),
    onMockSpam: () => {
      mockChat.emitSpam(14);
      return true;
    },
    onMockHighlight: () => mockChat.emitHighlightTest(),
    onClearMessages: () => renderer.clear(),
    onAutoMock: (on) => (on ? mockChat.start(1000) : mockChat.stop()),
    getStats: () => renderer.getDropStats(),
    onOpenReview: () => open("https://chromewebstore.google.com/detail/bapmefpfibkpmbcokkbmgjcjphdnkhch/reviews"),
    onOpenFeedback: () => open("https://github.com/201549BL/danmaku-twitch-chat/issues/new/choose"),
    onOpenGuide: () => open("https://github.com/201549BL/danmaku-twitch-chat#usage"),
    onOpenPrivacy: () => open("https://github.com/201549BL/danmaku-twitch-chat/blob/main/PRIVACY.md"),
    onOpenChangelog: () => open("https://github.com/201549BL/danmaku-twitch-chat/blob/main/CHANGELOG.md"),
    onOpenTranslationFeedback: () => open("https://github.com/201549BL/danmaku-twitch-chat/issues/new?template=translation-feedback.yml"),
  });
  settingsPanel.init();
  new DanmakuPlayerToggle({ onOpenSettings: () => settingsPanel.open() }).init();

  danmakuSettings.addListener(() => {
    renderer.onSettingsChange();
    overlay.updateAppearance();
    overlay.updateVisibility();
    renderSideChatNote();
  });
  renderSideChatNote();

  // The hover region editor is for people already watching, so it turns on
  // with the first play instead of greeting first-time visitors.
  let regionEditor = null;
  const enableRegionEditor = () => {
    if (regionEditor) return;
    regionEditor = new DanmakuRegionEditor({
      onOpenSettings: () => settingsPanel.open(),
      getStats: () => renderer.getDropStats(),
    });
    regionEditor.attach(overlay);
  };

  extension = { overlay, renderer, mockChat, settingsPanel, enableRegionEditor };
  if (!channel) {
    enableRegionEditor();
    demoChat.start();
    pointAtChat();
  }
}

// The pretend stream and its chat. Scene events drive the chat's mood and
// the on-stream alert cards.
const demoChat = new DemoChat(deliver, () => locale);
const scene = new FishingStream(document.querySelector("[data-scene]"), {
  onFrame: (expression, seconds) => window.demoFacecam?.update(expression, seconds),
  onEvent(name) {
    demoChat.onEvent(name);
    if (name === "smallCatch") showAlert("alertSmallTitle", "alertSmallBody", 3000);
    if (name === "alert") showAlert("alertLegendTitle", "alertLegendBody", 6000);
  },
});

let alertTimer = null;
function showAlert(titleKey, bodyKey, duration) {
  const width = drawCatchCard(streamAlert, {
    title: t(titleKey),
    body: t(bodyKey),
    legendary: titleKey === "alertLegendTitle",
  });
  // One card pixel per scene pixel: the scene is 320 pixels across the player.
  streamAlert.style.width = `calc(${width} * 100cqi / 320)`;
  streamAlert.setAttribute("data-visible", "");
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => streamAlert.removeAttribute("data-visible"), duration);
}

// First visit only: name the scrolling lines once they are on screen.
function pointAtChat() {
  const pointer = document.querySelector("[data-chat-pointer]");
  // The chat column already makes the link on wider screens.
  if (sideChatShown.matches) return;
  try {
    if (localStorage.getItem("danmaku-demo-pointer-seen")) return;
    localStorage.setItem("danmaku-demo-pointer-seen", "1");
  } catch {
    // Show it anyway.
  }
  const bandBottom = danmakuSettings.get("regionTop") + danmakuSettings.get("regionHeight");
  pointer.style.top = `calc(${Math.min(bandBottom, 80)}% + 8px)`;
  setTimeout(() => {
    if (player.dataset.state !== "demo") return;
    pointer.setAttribute("data-visible", "");
    setTimeout(() => pointer.removeAttribute("data-visible"), 6000);
  }, 6500);
}

function startDemo() {
  if (reduceMotion) scene.render(25);
  else scene.resume();
  if (extension) demoChat.start();
}

function stopDemo() {
  scene.stop();
  demoChat.stop();
  streamAlert.removeAttribute("data-visible");
}

const chat = new TwitchChat((message) => {
  if (message.channel !== channel) return;
  lastMessageAt = Date.now();
  arrivals.push(lastMessageAt);
  if (/https?:\/\//i.test(message.text)) return;
  deliver(toExtensionMessage(message, emotes));
});

let statusNote = "";

function setState(state) {
  player.dataset.state = state;
  renderStatus();
}

function channelLink() {
  const link = document.createElement("a");
  link.href = `https://www.twitch.tv/${channel}`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = channel;
  return link;
}

function renderStatus() {
  const state = player.dataset.state;
  statusLine.replaceChildren();
  playPrompt.replaceChildren();
  if (state === "demo") {
    const name = document.createElement("strong");
    name.textContent = "cozycast";
    statusLine.append(name);
    if (statusNote) {
      const note = document.createElement("span");
      note.className = "rate";
      note.textContent = statusNote;
      statusLine.append(note);
    }
  } else if (state === "offline") {
    const [before, after] = t("offline").split("{channel}");
    statusLine.append(before, channelLink(), after);
  } else {
    const dot = document.createElement("span");
    dot.className = "live-dot";
    statusLine.append(dot, channelLink());
    if (state === "ready") {
      const [before, after] = t("watchLive").split("{channel}");
      const pill = document.createElement("span");
      pill.className = "play-pill";
      pill.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';
      pill.append(before, channel, after);
      playPrompt.append(pill);
      return;
    }
    const now = Date.now();
    arrivals = arrivals.filter((time) => now - time < 5000);
    const rate = document.createElement("span");
    rate.className = "rate";
    rate.textContent = now - lastMessageAt > 15000 ? t("quiet") : `${(arrivals.length / 5).toFixed(1)} ${t("perSecond")}`;
    statusLine.append(rate);
  }
}

let twitchApi = null;
let twitchPlayer = null;

function loadTwitchApi() {
  twitchApi ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://player.twitch.tv/js/embed/v1.js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return twitchApi;
}

// Twitch's own controls are hidden (controls: false) and the frame ignores the
// mouse while playing, so its hover overlays never show; the bar below drives it.
// Twitch only starts playback from a click inside its frame, so the first play
// (and any resume after Twitch pauses itself) goes through Twitch's play icon.
async function showStream(name) {
  await loadTwitchApi();
  if (twitchPlayer) {
    twitchPlayer.setChannel(name);
    return;
  }
  const mount = document.createElement("div");
  mount.className = "player-embed";
  surface.prepend(mount);
  twitchPlayer = new Twitch.Player(mount, {
    channel: name,
    parent: [location.hostname],
    width: "100%",
    height: "100%",
    muted: true,
    autoplay: false,
    controls: false,
  });
  const frame = mount.querySelector("iframe");
  frame?.removeAttribute("allowfullscreen");
  if (frame) frame.allow = "autoplay";
  twitchPlayer.addEventListener(Twitch.Player.ONLINE, () => player.setAttribute("data-live", ""));
  twitchPlayer.addEventListener(Twitch.Player.OFFLINE, onOffline);
  twitchPlayer.addEventListener(Twitch.Player.PLAYING, () => {
    setState("playing");
    extension?.enableRegionEditor();
    syncSound();
  });
  twitchPlayer.addEventListener(Twitch.Player.PAUSE, () => setState("ready"));
}

function syncSound() {
  const muted = twitchPlayer.getMuted();
  muteButton.toggleAttribute("data-muted", muted);
  muteButton.setAttribute("aria-label", t(muted ? "unmute" : "mute"));
  volumeInput.value = muted ? 0 : twitchPlayer.getVolume();
}

muteButton.addEventListener("click", () => {
  if (!twitchPlayer) return;
  const unmute = twitchPlayer.getMuted();
  twitchPlayer.setMuted(!unmute);
  if (unmute && twitchPlayer.getVolume() === 0) twitchPlayer.setVolume(0.5);
  syncSound();
});

volumeInput.addEventListener("input", () => {
  if (!twitchPlayer) return;
  const volume = Number(volumeInput.value);
  twitchPlayer.setVolume(volume);
  twitchPlayer.setMuted(volume === 0);
  muteButton.toggleAttribute("data-muted", volume === 0);
});

function onOffline() {
  if (!channel) return;
  player.removeAttribute("data-live");
  setState("offline");
}

async function watch(name) {
  channel = name;
  lastMessageAt = Date.now();
  arrivals = [];
  stopDemo();
  extension?.renderer.clear();
  sideChatLog.replaceChildren();
  chat.join([name]);
  chat.partAllExcept(name);
  setState("ready");
  showStream(name).catch(() => backToDemo(t("twitchUnavailable")));

  const deadline = Date.now() + 5000;
  while (!chat.roomId(name) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 200));
  const roomId = chat.roomId(name);
  if (roomId && channel === name) emotes = await loadEmotes(roomId);
}

function backToDemo(note = "") {
  channel = null;
  if (chat.socket?.readyState === WebSocket.OPEN) chat.partAllExcept(null);
  twitchPlayer?.pause();
  player.removeAttribute("data-live");
  extension?.renderer.clear();
  sideChatLog.replaceChildren();
  statusNote = note;
  setState("demo");
  startDemo();
  if (note) setTimeout(() => { statusNote = ""; if (player.dataset.state === "demo") renderStatus(); }, 6000);
}

channelForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  // Takes a bare name or a pasted link such as https://www.twitch.tv/name?ref=x.
  const [name] = channelForm.elements.channel.value.trim().toLowerCase().replace(/^.*twitch\.tv\//, "").match(/^[a-z0-9_]*/);
  if (!name) return;
  channelForm.elements.channel.value = "";
  try {
    await chat.connect();
    watch(name);
  } catch {
    backToDemo(t("twitchUnavailable"));
  }
});

document.querySelector("[data-open-settings]").addEventListener("click", () => extension?.settingsPanel.open());
document.querySelector("[data-back-to-demo]").addEventListener("click", () => backToDemo());

// Hero backdrop: demo chat drifting right to left behind the headline, at one
// speed so lines in the same lane never catch up with each other.
function startHeroChat() {
  const hero = document.querySelector("[data-hero]");
  const layer = document.querySelector("[data-hero-chat]");
  if (reduceMotion) return;
  const LANES = [6, 17, 28, 62, 73, 84];
  const SPEED = 70; // px per second
  const lines = () => {
    const set = LINES[locale] ?? LINES.en;
    return [...set.calm, ...set.catch];
  };
  let order = [];
  let timer = null;

  const spawn = (progress = 0) => {
    if (!order.length) order = [...LANES].sort(() => Math.random() - 0.5);
    const viewer = VIEWERS[Math.floor(Math.random() * VIEWERS.length)];
    const pool = lines();
    const row = document.createElement("p");
    row.className = "hero-chat-line";
    row.style.top = `${order.pop()}%`;
    row.style.color = viewer.color;
    const text = document.createElement("span");
    for (const word of pool[Math.floor(Math.random() * pool.length)].split(" ")) {
      const emote = emoteFor(word);
      if (emote) {
        const image = new Image();
        image.src = emote;
        image.alt = "";
        text.append(" ", image);
      } else {
        text.append(` ${word}`);
      }
    }
    row.append(`${viewer.name}:`, text);
    layer.append(row);
    const from = layer.clientWidth;
    const to = -row.offsetWidth;
    const duration = ((from - to) / SPEED) * 1000;
    const animation = row.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration, easing: "linear" });
    animation.currentTime = progress * duration;
    animation.onfinish = () => row.remove();
  };

  // Start mid-flow so the hero is never empty on arrival.
  [0.3, 0.42, 0.54, 0.66, 0.78, 0.9].forEach((progress) => spawn(progress));

  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    layer.getAnimations({ subtree: true }).forEach((animation) => (entry.isIntersecting ? animation.play() : animation.pause()));
    if (entry.isIntersecting) timer = setInterval(spawn, 1500);
  }).observe(hero);
}
startHeroChat();

// Visitors can chat in the demo. Messages stay on this page: they go to the
// extension's renderer and the chat column, nowhere else. Each visitor gets a
// guest name that sticks in this browser.
const chatForm = document.querySelector("[data-chat-form]");
const visitor = (() => {
  let name = null;
  try {
    name = localStorage.getItem("danmaku-demo-name");
  } catch {}
  if (!name) {
    name = `guest_${1000 + Math.floor(Math.random() * 9000)}`;
    try {
      localStorage.setItem("danmaku-demo-name", name);
    } catch {}
  }
  return { name, color: "#bfa8ff" };
})();
let lastVisitorMessage = 0;
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = chatForm.elements.message;
  const text = input.value.trim().replace(/\s+/g, " ");
  if (!text || player.dataset.state !== "demo" || Date.now() - lastVisitorMessage < 700) return;
  lastVisitorMessage = Date.now();
  input.value = "";
  demoChat.visitorSays(visitor, text);
});

const help = document.querySelector("[data-help]");
const helpToggle = help.querySelector("[data-help-toggle]");
const setHelpOpen = (open) => {
  help.toggleAttribute("data-open", open);
  helpToggle.setAttribute("aria-expanded", String(open));
};
helpToggle.addEventListener("click", () => setHelpOpen(!help.hasAttribute("data-open")));
document.addEventListener("click", (event) => !help.contains(event.target) && setHelpOpen(false));
document.addEventListener("keydown", (event) => event.key === "Escape" && setHelpOpen(false));
// Real fullscreen where the browser allows it on an element; otherwise (iPhone
// Safari, embedded browsers) the player fills the window instead.
const playerFrame = document.querySelector("[data-player-frame]");
const fullscreenButton = document.querySelector("[data-fullscreen]");

function setExpanded(expanded) {
  playerFrame.toggleAttribute("data-expanded", expanded);
  document.documentElement.classList.toggle("player-expanded", expanded);
}

fullscreenButton.addEventListener("click", () => {
  if (document.fullscreenElement) {
    document.exitFullscreen();
    return;
  }
  if (playerFrame.hasAttribute("data-expanded")) {
    setExpanded(false);
    return;
  }
  if (!document.fullscreenEnabled || !playerFrame.requestFullscreen) {
    setExpanded(true);
    return;
  }
  let settled = false;
  playerFrame.requestFullscreen().then(() => { settled = true; }, () => { settled = true; setExpanded(true); });
  setTimeout(() => {
    if (!settled && !document.fullscreenElement) setExpanded(true);
  }, 600);
});

document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) setExpanded(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && playerFrame.hasAttribute("data-expanded")) setExpanded(false);
});

// Only animate the scene while the player is on screen.
new IntersectionObserver(([entry]) => {
  if (player.dataset.state !== "demo" || reduceMotion) return;
  if (entry.isIntersecting) scene.resume();
  else scene.stop();
}).observe(player);

document.addEventListener("localechange", () => statusLine && renderStatus());
setInterval(() => player.dataset.state === "playing" && renderStatus(), 1000);
setState("demo");
startDemo();
startExtension().catch((error) => console.error("[Danmaku demo] Extension failed to start", error));
