// Reads public Twitch chat anonymously over Twitch's chat WebSocket.
// Nothing is sent to Twitch except joining channels.

// The landing page shows strangers' chat, so mask the worst words.
const MASKED = /\b(\w*(?:fuck|shit|cunt|retard|nigg|fag|whore|slut|rape|bitch)\w*|kys)\b/gi;
const mask = (text) => text.replace(MASKED, (word) => word[0] + "•".repeat(Math.min(5, word.length - 1)));

// Global badge images; channel-specific badges need an API key, so they are skipped.
const BADGE_IMAGES = {
  broadcaster: "https://static-cdn.jtvnw.net/badges/v1/5527c58c-fb7d-422d-b71b-f309dcb85cc1/2",
  moderator: "https://static-cdn.jtvnw.net/badges/v1/3267646d-33f0-4b17-b3df-f923a41db1d0/2",
  vip: "https://static-cdn.jtvnw.net/badges/v1/b817aba4-fad8-49e2-b88a-7cc744dfa6ec/2",
};

function unescapeTag(value) {
  return value.replace(/\\(.)/g, (_, char) => ({ s: " ", ":": ";", "\\": "\\", r: "\r", n: "\n" })[char] ?? char);
}

function parseLine(line) {
  let rest = line;
  const tags = {};
  if (rest.startsWith("@")) {
    const end = rest.indexOf(" ");
    for (const pair of rest.slice(1, end).split(";")) {
      const split = pair.indexOf("=");
      tags[pair.slice(0, split)] = unescapeTag(pair.slice(split + 1));
    }
    rest = rest.slice(end + 1);
  }
  let prefix = "";
  if (rest.startsWith(":")) {
    const end = rest.indexOf(" ");
    prefix = rest.slice(1, end);
    rest = rest.slice(end + 1);
  }
  const textStart = rest.indexOf(" :");
  const text = textStart === -1 ? "" : rest.slice(textStart + 2);
  const [command, channel] = (textStart === -1 ? rest : rest.slice(0, textStart)).split(" ");
  return { tags, prefix, command, channel: channel?.replace(/^#/, ""), text };
}

class TwitchChat {
  constructor(onMessage) {
    this.onMessage = onMessage;
    this.joined = new Set();
    this.rooms = new Map();
  }

  connect() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      const socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443");
      this.socket = socket;
      socket.onopen = () => {
        socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
        socket.send("PASS SCHMOOPIIE");
        socket.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`);
      };
      socket.onerror = () => reject(new Error("Twitch chat is unreachable"));
      socket.onclose = () => {
        this.ready = null;
        this.joined.clear();
        reject(new Error("Twitch chat closed"));
      };
      socket.onmessage = (event) => {
        for (const line of event.data.split("\r\n")) {
          if (!line) continue;
          if (line.startsWith("PING")) {
            socket.send(line.replace("PING", "PONG"));
            continue;
          }
          const message = parseLine(line);
          if (message.command === "001") resolve();
          else if (message.command === "ROOMSTATE" && message.tags["room-id"]) {
            this.rooms.set(message.channel, message.tags["room-id"]);
          } else if (message.command === "PRIVMSG") {
            this.onMessage(message);
          }
        }
      };
    });
    return this.ready;
  }

  join(channels) {
    const fresh = channels.filter((channel) => !this.joined.has(channel));
    if (!fresh.length) return;
    fresh.forEach((channel) => this.joined.add(channel));
    this.socket.send(`JOIN ${fresh.map((channel) => `#${channel}`).join(",")}`);
  }

  part(channels) {
    const leaving = channels.filter((channel) => this.joined.has(channel));
    if (!leaving.length) return;
    leaving.forEach((channel) => this.joined.delete(channel));
    this.socket.send(`PART ${leaving.map((channel) => `#${channel}`).join(",")}`);
  }

  partAllExcept(keep) {
    const leaving = [...this.joined].filter((channel) => channel !== keep);
    if (!leaving.length) return;
    leaving.forEach((channel) => this.joined.delete(channel));
    this.socket.send(`PART ${leaving.map((channel) => `#${channel}`).join(",")}`);
  }

  roomId(channel) {
    return this.rooms.get(channel);
  }
}

async function getJson(url) {
  try {
    const response = await fetch(url);
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

let globalEmotes = null;
const loadGlobalEmotes = () => (globalEmotes ??= Promise.all([
  getJson("https://7tv.io/v3/emote-sets/global"),
  getJson("https://api.betterttv.net/3/cached/emotes/global"),
  getJson("https://api.betterttv.net/3/cached/frankerfacez/emotes/global"),
]).then(([seventv, bttv, ffz]) => emoteMap(seventv?.emotes, bttv, ffz)));

function emoteMap(seventv = [], bttv = [], ffz = []) {
  const map = new Map();
  for (const emote of ffz ?? []) map.set(emote.code, emote.images?.["2x"] ?? emote.images?.["1x"]);
  for (const emote of bttv ?? []) map.set(emote.code, `https://cdn.betterttv.net/emote/${emote.id}/2x`);
  for (const emote of seventv ?? []) {
    const host = emote.data?.host?.url;
    if (host) map.set(emote.name, `https:${host}/2x.webp`);
  }
  return map;
}

async function loadEmotes(roomId) {
  const [global, seventv, bttv, ffz] = await Promise.all([
    loadGlobalEmotes(),
    getJson(`https://7tv.io/v3/users/twitch/${roomId}`),
    getJson(`https://api.betterttv.net/3/cached/users/twitch/${roomId}`),
    getJson(`https://api.betterttv.net/3/cached/frankerfacez/users/twitch/${roomId}`),
  ]);
  const channel = emoteMap(
    seventv?.emote_set?.emotes,
    [...(bttv?.channelEmotes ?? []), ...(bttv?.sharedEmotes ?? [])],
    ffz,
  );
  return new Map([...global, ...channel]);
}

// Builds the message shape src/content/chat-observer.js produces from Twitch's DOM.
function toExtensionMessage({ tags, prefix, text }, emotes) {
  const action = text.match(/^\u0001ACTION (.*)\u0001$/);
  const body = action ? action[1] : text;
  const chars = Array.from(body);
  const twitchEmotes = new Map();
  for (const entry of (tags.emotes || "").split("/").filter(Boolean)) {
    const [id, ranges] = entry.split(":");
    for (const range of ranges.split(",")) {
      const [start, end] = range.split("-").map(Number);
      twitchEmotes.set(start, { end, src: `https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0` });
    }
  }

  const segments = [];
  let buffer = "";
  const flush = () => {
    if (buffer) segments.push({ type: "text", value: mask(buffer) });
    buffer = "";
  };
  let index = 0;
  while (index < chars.length) {
    const twitch = twitchEmotes.get(index);
    if (twitch) {
      flush();
      segments.push({ type: "image", src: twitch.src, alt: chars.slice(index, twitch.end + 1).join("") });
      index = twitch.end + 1;
      continue;
    }
    if (chars[index] === " ") {
      buffer += " ";
      index += 1;
      continue;
    }
    let end = index;
    while (end < chars.length && chars[end] !== " " && !twitchEmotes.has(end)) end += 1;
    const word = chars.slice(index, end).join("");
    const src = emotes.get(word);
    if (src) {
      flush();
      segments.push({ type: "image", src, alt: word });
    } else {
      buffer += word;
    }
    index = end;
  }
  flush();

  const username = mask(tags["display-name"] || prefix.split("!")[0]);
  const badges = (tags.badges || "")
    .split(",")
    .map((badge) => badge.split("/")[0])
    .filter((role) => BADGE_IMAGES[role])
    .map((role) => ({ src: BADGE_IMAGES[role], alt: role }));
  const replyTo = tags["reply-parent-display-name"]
    ? { username: tags["reply-parent-display-name"], quote: mask(tags["reply-parent-msg-body"] || "") }
    : null;

  return {
    id: tags.id || `${Date.now()}-${Math.random()}`,
    username,
    displayName: username,
    text: segments.map((segment) => (segment.type === "text" ? segment.value : ` ${segment.alt} `)).join("").trim(),
    segments,
    badges,
    replyTo,
    color: tags.color || "",
    timestamp: Date.now(),
    rawElement: null,
  };
}
