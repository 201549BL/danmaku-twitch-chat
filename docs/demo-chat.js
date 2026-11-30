// Chat for the pretend "cozycast" stream. It follows the scene's events, so
// chat is calm while waiting, tense during the fight and floods on the catch,
// which is what makes the extension's Dynamic mode kick in.
// Emotes and badges are tiny original pixel sprites turned into images here.

const PIXEL_ART = {
  KoiPog: {
    colors: { o: "#f2893a", w: "#f6efe3", e: "#1b1626", m: "#c0392b" },
    rows: [
      "...oooooo...",
      "..owwwwwoo..",
      ".owwwwwwwwo.",
      "oowewwwwewoo",
      "oowwwwwwwwoo",
      "oowwwmmwwwoo",
      ".owwmmmmwwo.",
      ".oowwmmwwoo.",
      "..oowwwwoo..",
      "...oooooo...",
    ],
  },
  cozyHeart: {
    colors: { r: "#ef5b7a", p: "#ff9db3", d: "#b8365a" },
    rows: [
      ".rr....rr.",
      "rprr..rrrr",
      "rprrrrrrrr",
      "rrrrrrrrrr",
      ".rrrrrrrd.",
      "..rrrrrd..",
      "...rrrd...",
      "....rd....",
    ],
  },
  frogWave: {
    colors: { g: "#6cc46a", d: "#3f8f4f", w: "#ffffff", e: "#1b1626", p: "#f39ab7" },
    rows: [
      ".gg....gg..",
      "gwwg..gwwg.",
      "gweg..gweg.",
      "gggggggggg.",
      "ggpggggpgg.g",
      "gggeeeeggg.g",
      ".gggggggg.gg",
      "..dddddd....",
    ],
  },
  sparkle: {
    colors: { y: "#ffe27a", w: "#fffbe6" },
    rows: [
      "....y....",
      "....y....",
      "...yyy...",
      "yyyywyyyy",
      "...yyy...",
      "....y....",
      "....y....",
    ],
  },
  modBadge: {
    colors: { g: "#00a35c", w: "#ffffff" },
    rows: ["ggggggggg", "gggggggwg", "ggggggwgg", "gggggwggg", "gwgwwgggg", "ggwwggggg", "ggwwwgggg", "gwggggggg", "ggggggggg"],
  },
  vipBadge: {
    colors: { p: "#e005b9", w: "#ffffff" },
    rows: ["....p....", "...ppp...", "..ppwpp..", ".ppwwwpp.", "ppwwwwwpp", ".ppwwwpp.", "..ppwpp..", "...ppp...", "....p...."],
  },
  liveBadge: {
    colors: { r: "#e91916", w: "#ffffff" },
    rows: ["rrrrrrrrr", "rrrrrrrrr", "rrwwrrrrr", "rrwwwwrrr", "rrwwwwwwr", "rrwwwwrrr", "rrwwrrrrr", "rrrrrrrrr", "rrrrrrrrr"],
  },
};

function pixelImage({ colors, rows }, scale = 4) {
  const canvas = document.createElement("canvas");
  const width = Math.max(...rows.map((row) => row.length));
  canvas.width = width * scale;
  canvas.height = rows.length * scale;
  const ctx = canvas.getContext("2d");
  rows.forEach((row, y) => {
    [...row].forEach((key, x) => {
      if (!colors[key]) return;
      ctx.fillStyle = colors[key];
      ctx.fillRect(x * scale, y * scale, scale, scale);
    });
  });
  return canvas.toDataURL("image/png");
}

const DEMO_IMAGES = Object.fromEntries(Object.entries(PIXEL_ART).map(([name, art]) => [name, pixelImage(art)]));

// Real global emotes, loaded from the providers' CDNs like on Twitch. The
// pixel-art ones above stand in for the channel's own emotes.
const seventv = (id) => `https://cdn.7tv.app/emote/${id}/2x.webp`;
const bttv = (id) => `https://cdn.betterttv.net/emote/${id}/2x`;
const ffz = (id) => `https://cdn.frankerfacez.com/emote/${id}/2`;
const GLOBAL_EMOTES = {
  TeaTime: seventv("01HM4P26CR000449DZBT4FVMA5"),
  peepoHappy: seventv("01GAZ199Z8000FEWHS6AT5QZV0"),
  peepoSad: seventv("01GAZ4SBX80007YCE2RXBT44B2"),
  peepoPls: seventv("01HM524VE80004SKSHMCZWXH1T"),
  PETPET: seventv("01FE3XY508000AA32JP519W2EW"),
  Clap: seventv("01GAM8EFQ00004MXFXAJYKA859"),
  PartyParrot: seventv("01FKSDK14G0008TM5NY9QEG0QV"),
  AlienDance: seventv("01GB2ZJFBG000DTBJYANG8XYFP"),
  GuitarTime: seventv("01G98V5RFG0001CD052SPS435F"),
  Stare: seventv("01GG3YGWK8000DWE419062SG28"),
  FeelsStrongMan: seventv("01GB4EV0Q800090V9B3D8CGEHV"),
  glorp: seventv("01H16FA16G0005EZED5J0EY7KN"),
  monkaS: bttv("56e9f494fff3cc5c35e5287e"),
  FeelsGoodMan: bttv("566c9fde65dbbdab32ec053e"),
  LuL: bttv("567b00c61ddbe1786688a633"),
  "D:": bttv("55028cd2135896936880fdd7"),
  FishMoley: bttv("566ca00f65dbbdab32ec0544"),
  SourPls: bttv("566ca38765dbbdab32ec0560"),
  CatBag: ffz(25927),
};

function emoteFor(word) {
  if (GLOBAL_EMOTES[word]) return GLOBAL_EMOTES[word];
  return word.endsWith("Badge") ? null : DEMO_IMAGES[word] ?? null;
}

const BADGES = {
  broadcaster: { src: DEMO_IMAGES.liveBadge, alt: "broadcaster" },
  moderator: { src: DEMO_IMAGES.modBadge, alt: "moderator" },
  vip: { src: DEMO_IMAGES.vipBadge, alt: "vip" },
};

const STREAMER = { name: "cozycast", color: "#f2a65a", badges: ["broadcaster"] };
const MOD = { name: "mossy_mod", color: "#5fd39a", badges: ["moderator"] };

const VIEWERS = [
  { name: "pixelpanda", color: "#69e6d3" },
  { name: "teatime_tom", color: "#ffb86b" },
  { name: "LurkingLeaf", color: "#8be08b" },
  { name: "rainyday_rin", color: "#9ab8ff" },
  { name: "koi_enjoyer", color: "#ff8f6b" },
  { name: "nightowl42", color: "#c6a2ff" },
  { name: "frogsong", color: "#7fd27a" },
  { name: "Bait_and_Switch", color: "#ffd155" },
  { name: "sleepy_sardine", color: "#7cc4ff" },
  { name: "Mirela", color: "#f279cd" },
  { name: "dockside_dan", color: "#e8a86a" },
  { name: "lantern_moth", color: "#ffe68a" },
  { name: "quietwaters", color: "#8fd6e8" },
  { name: "BobberBob", color: "#ff7272" },
  { name: "cattail", color: "#b7d17a" },
];

// The extension puts VIPs and mods first when chat is busy, so they speak rarely
// here or they would take over the overlay.
const VIP = { name: "Juniper_V", color: "#ff9cd0", badges: ["vip"] };

const LINES = {
  en: {
    calm: [
      "this is so relaxing", "the water looks unreal tonight", "lurking with tea TeaTime", "first time here, love the vibe peepoHappy",
      "any bites yet?", "frogWave", "sunset streams are the best streams", "putting this on my second monitor", "GuitarTime",
      "chat what bait is that", "sparkle", "you can hear the crickets", "hi from Norway frogWave", "the fireflies are back sparkle",
      "cozyHeart cozyHeart", "patience is the whole game", "i could watch this for hours", "is that a lily pad", "evening chat peepoHappy",
      "TeaTime", "CatBag", "glorp", "FishMoley", "peepoPls",
    ],
    nibble: ["BOBBER MOVED", "wait wait wait", "nibble!!", "monkaS", "don't pull yet", "shhh chat Stare", "something's down there", "Stare"],
    small: ["a fish!", "baby fish KoiPog", "so small cozyHeart", "let him go", "bluegill gang", "W", "tiny but mighty", "LuL", "FishMoley", "PETPET"],
    fight: [
      "HE'S HOOKED", "monkaS monkaS", "keep the line tight", "it's a big one", "don't let it snap", "monkaS",
      "chat stay calm", "HOLD", "the rod is bending!!", "this is the one", "monkaS it's pulling hard", "come on come on", "Stare",
    ],
    jump: ["DID YOU SEE THAT", "IT'S ORANGE", "KOI??", "KoiPog", "that thing is HUGE", "D:", "D: D:"],
    catch: [
      "LEGENDARY KoiPog", "KoiPog KoiPog KoiPog", "NO WAY", "14 KILOS", "clip it", "W STREAM", "PartyParrot PartyParrot",
      "LETS GOOO", "KoiPog", "GG", "chat we witnessed history", "frame it", "LEGEND", "the koi is real", "cozyHeart KoiPog",
      "Clap Clap Clap", "peepoPls", "AlienDance", "FeelsStrongMan", "SourPls", "PartyParrot",
    ],
    hold: ["look at those colors", "what a beauty", "name it", "it should be called Gerald", "release it cozyHeart", "my heart rate", "PETPET", "FeelsGoodMan"],
    release: ["bye koi cozyHeart", "swim free", "frogWave", "see you next stream", "respect", "peepoSad", "FeelsGoodMan", "Clap"],
    streamer: {
      cast: "ok, one more cast",
      bigBite: "oh. oh that's a big one",
      catch: "CHAT. CHAT LOOK AT IT",
      release: "back you go, buddy cozyHeart",
    },
    mod: "no backseat fishing please cozyHeart",
    // Replies when a visitor types in the demo chat. {name} is their name.
    welcome: {
      streamer: ["welcome in {name} cozyHeart", "hey {name}! grab a seat TeaTime", "{name} thanks for hanging out frogWave"],
      viewers: ["hi {name} frogWave", "welcome {name}", "@{name} peepoHappy", "{name} you're just in time"],
    },
  },
  ja: {
    calm: ["癒される", "水面がきれい", "お茶飲みながら見てます TeaTime", "初見です frogWave", "釣れた？", "夕焼け配信いいね", "虫の声が聞こえる", "ずっと見ていられる", "sparkle", "peepoHappy", "CatBag", "GuitarTime"],
    nibble: ["ウキ動いた！", "まだまだ", "monkaS", "静かに… Stare"],
    small: ["釣れた！", "ちっちゃい cozyHeart", "かわいい", "逃がしてあげて", "PETPET", "LuL"],
    fight: ["かかった！", "monkaS monkaS", "糸切れないで", "でかいぞ", "がんばれ", "竿しなってる！"],
    jump: ["今の見た！？", "オレンジ！", "鯉！？", "KoiPog", "D:"],
    catch: ["伝説の KoiPog", "KoiPog KoiPog KoiPog", "うおおお", "14キロ！", "クリップして", "神回", "PartyParrot PartyParrot", "おめでとう", "Clap Clap", "peepoPls", "AlienDance"],
    hold: ["きれいな色", "名前つけよう", "逃がしてあげて cozyHeart", "PETPET"],
    release: ["またね cozyHeart", "元気でね", "frogWave", "peepoSad", "FeelsGoodMan"],
    streamer: {
      cast: "よし、もう一回投げるね",
      bigBite: "あ、これは大きいぞ",
      catch: "みんな見て！！",
      release: "またね cozyHeart",
    },
    mod: "指示厨は控えめにね cozyHeart",
    welcome: {
      streamer: ["{name} いらっしゃい cozyHeart", "{name} ゆっくりしてってね TeaTime", "{name} 来てくれてありがとう frogWave"],
      viewers: ["{name} こんばんは frogWave", "{name} いらっしゃい", "@{name} peepoHappy"],
    },
  },
};

// Messages per second for each stretch of the scene. The extension's Dynamic
// mode treats more than ~2 per second as busy, so everything stays under that
// except the fight's peak and the catch, which is the one moment it should fire.
const CHAT_PACE = {
  calm: 0.85,
  nibble: 1.3,
  small: 1.5,
  fight: 2.2,
  jump: 5,
  catch: 14,
  hold: 1.6,
  release: 1,
};

class DemoChat {
  constructor(deliver, getLocale) {
    this.deliver = deliver;
    this.getLocale = getLocale;
    this.mood = "calm";
    this.timer = null;
    this.counter = 0;
  }

  lines() {
    return LINES[this.getLocale()] ?? LINES.en;
  }

  start() {
    if (this.timer) return;
    const next = () => {
      this.say(this.randomViewer(), this.pick(this.lines()[this.mood]));
      const rate = CHAT_PACE[this.mood];
      this.timer = setTimeout(next, (1000 / rate) * (0.4 + Math.random() * 1.2));
    };
    this.timer = setTimeout(next, 400);
  }

  stop() {
    clearTimeout(this.timer);
    this.timer = null;
  }

  // Scene events from FishingStream.
  onEvent(name) {
    const lines = this.lines();
    const moods = {
      cast: "calm", nibble: "nibble", smallBite: "nibble", smallCatch: "small", smallRelease: "calm",
      bigNibble: "nibble", bigBite: "fight", koiJump: "jump", catch: "catch", alert: "catch", release: "release",
    };
    if (moods[name]) this.setMood(moods[name]);
    if (!this.timer) return;

    if (name === "nibble") setTimeout(() => this.setMood("calm"), 2500);
    if (name === "koiJump") setTimeout(() => this.setMood("fight"), 1800);
    if (name === "alert") setTimeout(() => this.setMood("hold"), 5000);
    if (name === "release") setTimeout(() => this.setMood("calm"), 4000);

    const streamerLine = lines.streamer[name];
    if (streamerLine && (name !== "cast" || Math.random() < 0.5)) setTimeout(() => this.say(STREAMER, streamerLine), 500);
    if (name === "bigBite") setTimeout(() => this.say(MOD, lines.mod), 3500);
  }

  // A message the visitor typed. Someone usually says hi back, the streamer
  // only on the first message.
  visitorSays(visitor, text) {
    this.say(visitor, text);
    const { welcome } = this.lines();
    const first = !this.greeted;
    this.greeted = true;
    if (!first && Math.random() < 0.6) return;
    const [chatter, lines] = first ? [STREAMER, welcome.streamer] : [this.pick(VIEWERS), welcome.viewers];
    setTimeout(() => this.say(chatter, this.pick(lines).replace("{name}", visitor.name)), 1200 + Math.random() * 1200);
  }

  setMood(mood) {
    this.mood = mood;
  }

  pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  randomViewer() {
    return Math.random() < 0.04 ? VIP : this.pick(VIEWERS);
  }

  say(chatter, text) {
    const segments = [];
    for (const word of text.split(" ")) {
      const previous = segments.at(-1);
      const emote = emoteFor(word);
      if (emote) {
        if (previous?.type === "text") previous.value += " ";
        segments.push({ type: "image", src: emote, alt: word });
      } else if (previous?.type === "text") {
        previous.value += ` ${word}`;
      } else {
        segments.push({ type: "text", value: previous ? ` ${word}` : word });
      }
    }

    let replyTo = null;
    if (Math.random() < 0.08 && this.lastSpeaker && this.lastSpeaker !== chatter.name) {
      replyTo = { username: this.lastSpeaker, quote: this.lastText };
    }
    this.lastSpeaker = chatter.name;
    this.lastText = text;

    this.deliver({
      id: `demo-${Date.now()}-${this.counter++}`,
      username: chatter.name,
      displayName: chatter.name,
      text,
      segments,
      badges: (chatter.badges ?? []).map((role) => BADGES[role]),
      replyTo,
      color: chatter.color,
      timestamp: Date.now(),
      rawElement: null,
    });
  }
}
