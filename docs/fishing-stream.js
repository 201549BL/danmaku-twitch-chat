// "cozycast": a pretend fishing stream drawn in pixel art, so the extension
// has something to run over without real footage. One loop is CYCLE seconds;
// the chat script (demo-chat.js) follows the same timeline via onEvent.

const W = 320;
const H = 180;
const HORIZON = 100;
const CYCLE = 64;

const REST = { x: 132, y: 131 };
const HANDS = { x: 247, y: 113 };

// Timeline of one loop: [start second, event name].
const TIMELINE = [
  [0, "cast"],
  [8, "nibble"],
  [13, "smallBite"],
  [15, "smallCatch"],
  [18, "smallRelease"],
  [18.5, "cast"],
  [27, "nibble"],
  [33, "bigNibble"],
  [35.5, "bigBite"],
  [41, "koiJump"],
  [46, "catch"],
  [47.2, "alert"],
  [60, "release"],
];

const PALETTE = {
  sky: ["#1a1838", "#24214a", "#30295a", "#41306a", "#583873", "#744076", "#954a77", "#b65a75", "#d57472", "#e9926f"],
  sun: "#ffd28a",
  sunGlow: "#f6ad7b",
  farHills: "#4a3466",
  hills: "#33264f",
  trees: "#211b38",
  water: ["#2a2c55", "#252650", "#20214a", "#1b1c42"],
  shimmer: "#4f4f86",
  streak: ["#f3a77d", "#ffd28a"],
  plank: "#6a4532",
  plankLight: "#86583d",
  post: "#3a251c",
  hat: "#d1a868",
  hatBand: "#8a5a3c",
  coat: "#3d6e62",
  coatDark: "#2c5249",
  skin: "#e6b79c",
  boots: "#2b2230",
  rod: "#9a7550",
  line: "rgba(230, 225, 245, 0.75)",
  bobberTop: "#ea4f4f",
  bobberBottom: "#f4efe4",
  ripple: "#6d6aa3",
  firefly: "#ffe68a",
  star: "#e9e6ff",
  pad: "#2f5d4c",
  padLight: "#3f7560",
  flower: "#f3a6c8",
  meterFrame: "#120f22",
  splash: "#cfd3f5",
};


const KOI = [
  "....oooooo......",
  "..oowwwwoooo..oo",
  ".owwwoowwwwoo.oo",
  "oeowwwwwwoowoooo",
  ".owwoowwwwwoo.oo",
  "..oowwwwoooo..oo",
  "....oooooo......",
];
const BLUEGILL = [
  "..bbbbb..b",
  ".bebllbbbb",
  "bbllllbbbb",
  ".bbbbbb..b",
];
const SPRITE_COLORS = { o: "#f2893a", w: "#f6efe3", e: "#1b1626", b: "#6fa7c9", l: "#a9d3e6" };

// The on-stream catch card, drawn at the scene's own pixel size so it reads as
// part of the game: a notched pixel frame, the fish sprite, and text rendered
// small and snapped to hard pixels (which also works for Japanese). The caller
// scales the canvas up with image-rendering: pixelated, 1 canvas pixel to 1
// scene pixel. Returns the card's width in scene pixels.
function drawCatchCard(canvas, { title, body, legendary }) {
  const fish = legendary ? KOI : BLUEGILL;
  // Kanji need a pixel more than Latin text to stay readable.
  const cjk = /[\u3000-\u9fff\uff00-\uffef]/.test(title + body);
  const titleFont = `bold ${cjk ? 11 : 10}px system-ui, sans-serif`;
  const bodyFont = `${cjk ? 10 : 9}px system-ui, sans-serif`;
  const measure = canvas.getContext("2d");
  measure.font = titleFont;
  const titleWidth = Math.ceil(measure.measureText(title).width);
  measure.font = bodyFont;
  const bodyWidth = Math.ceil(measure.measureText(body).width);
  const fishWidth = fish[0].length;
  const width = 6 + fishWidth + 5 + Math.max(titleWidth, bodyWidth) + 7;
  const height = 30;
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  const rect = (color, x, y, w, h) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };

  // Frame: dark outline, gold (orange for the legendary catch) border, a lit
  // top edge, notched corners like the fight meter.
  const gold = legendary ? "#ff9a5c" : PALETTE.sun;
  rect(PALETTE.meterFrame, 1, 0, width - 2, height);
  rect(PALETTE.meterFrame, 0, 1, width, height - 2);
  rect(gold, 2, 1, width - 4, height - 2);
  rect(gold, 1, 2, width - 2, height - 4);
  rect(PALETTE.sky[1], 2, 2, width - 4, height - 4);
  rect(PALETTE.sky[3], 3, 3, width - 6, 1);
  rect(PALETTE.meterFrame, 3, height - 4, width - 6, 1);

  // The fish, centered vertically on the left.
  const fishTop = Math.round((height - fish.length) / 2);
  fish.forEach((row, y) => {
    [...row].forEach((key, x) => {
      if (SPRITE_COLORS[key]) rect(SPRITE_COLORS[key], 6 + x, fishTop + y, 1, 1);
    });
  });

  // Text drawn small on its own layer, then snapped to fully on or off pixels.
  const textX = 6 + fishWidth + 5;
  const text = document.createElement("canvas");
  text.width = width - textX;
  text.height = height;
  const t = text.getContext("2d");
  t.font = titleFont;
  t.fillStyle = gold;
  t.fillText(title, 0, 13);
  t.font = bodyFont;
  t.fillStyle = "#fff3dc";
  t.fillText(body, 0, 24);
  const pixels = t.getImageData(0, 0, text.width, text.height);
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] > 96 ? 255 : 0;
  t.putImageData(pixels, 0, 0);
  c.drawImage(text, textX, 0);
  return width;
}

function seeded(seed) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return value / 2147483647;
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (t) => t * t * (3 - 2 * t);

class FishingStream {
  constructor(canvas, { onEvent, onFrame } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    canvas.width = W;
    canvas.height = H;
    this.ctx.imageSmoothingEnabled = false;
    this.onEvent = onEvent ?? (() => {});
    this.onFrame = onFrame ?? (() => {});
    this.background = this.paintBackground();
    const random = seeded(7);
    this.stars = Array.from({ length: 34 }, () => ({ x: Math.floor(random() * W), y: Math.floor(random() * 58), phase: random() * 6 }));
    this.fireflies = Array.from({ length: 9 }, () => ({ x: random() * W, y: 86 + random() * 26, phase: random() * 6, speed: 0.3 + random() * 0.5 }));
    this.shimmer = Array.from({ length: 26 }, () => ({ x: Math.floor(random() * W), y: HORIZON + 4 + Math.floor(random() * 76), length: 3 + Math.floor(random() * 9), phase: random() * 6 }));
    this.splashes = [];
    this.lastCycleTime = -1;
    this.started = null;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    const frame = (now) => {
      if (!this.running) return;
      this.started ??= now - 0.2 * 1000;
      this.render((now - this.started) / 1000);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.started !== null) this.pausedAt = performance.now();
  }

  resume() {
    if (this.pausedAt) this.started += performance.now() - this.pausedAt;
    this.pausedAt = null;
    this.start();
  }

  paintBackground() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const px = (color, x, y, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    };

    // Sky in bands, with a checkerboard row between bands for a dithered edge.
    const bands = PALETTE.sky;
    const bandHeight = HORIZON / bands.length;
    bands.forEach((color, index) => px(color, 0, Math.round(index * bandHeight), W, Math.ceil(bandHeight) + 1));
    for (let index = 1; index < bands.length; index += 1) {
      const y = Math.round(index * bandHeight);
      for (let x = index % 2; x < W; x += 2) px(bands[index - 1], x, y);
    }

    // Setting sun with a stepped glow.
    const sun = { x: 104, y: 92 };
    for (const [radius, color] of [[26, "#c86a74"], [19, "#dd8174"], [13, PALETTE.sunGlow]]) {
      for (let y = -radius; y <= radius; y += 1) {
        const half = Math.round(Math.sqrt(radius * radius - y * y));
        if (sun.y + y < HORIZON) px(color, sun.x - half, sun.y + y, half * 2, 1);
      }
    }
    for (let y = -9; y <= 9; y += 1) {
      const half = Math.round(Math.sqrt(81 - y * y));
      if (sun.y + y < HORIZON) px(PALETTE.sun, sun.x - half, sun.y + y, half * 2, 1);
    }

    // Far hills, near hills, then a pine treeline.
    const ridge = (color, base, amplitude, frequency, offset) => {
      for (let x = 0; x < W; x += 1) {
        const top = Math.round(base - amplitude * (Math.sin(x * frequency + offset) * 0.6 + Math.sin(x * frequency * 2.3 + offset * 1.7) * 0.4));
        px(color, x, top, 1, HORIZON - top);
      }
    };
    ridge(PALETTE.farHills, 86, 9, 0.018, 1.2);
    ridge(PALETTE.hills, 93, 6, 0.03, 4.1);
    const random = seeded(11);
    for (let x = -4; x < W + 4; x += 3 + Math.floor(random() * 4)) {
      if (x > 70 && x < 140 && random() < 0.75) continue;
      const height = 6 + Math.floor(random() * 10);
      for (let row = 0; row < height; row += 1) {
        const half = Math.floor(row / 2.4);
        px(PALETTE.trees, x - half, HORIZON - height + row, half * 2 + 1, 1);
      }
    }
    px(PALETTE.trees, 0, HORIZON - 2, W, 2);

    // Water in bands, darker toward the viewer.
    PALETTE.water.forEach((color, index) => px(color, 0, HORIZON + index * 20, W, 20));
    px("#3a2f5c", 0, HORIZON, W, 1);

    // Treeline reflection.
    for (let x = 0; x < W; x += 2) {
      if (x > 70 && x < 140) continue;
      px("#1c1a3a", x, HORIZON + 1, 1, 2 + (x % 5 === 0 ? 2 : 0));
    }

    // Lily pads, front left.
    for (const [x, y, width] of [[96, 152, 12], [114, 162, 9], [84, 168, 10]]) {
      px(PALETTE.pad, x, y, width, 3);
      px(PALETTE.pad, x + 1, y - 1, width - 2, 1);
      px(PALETTE.padLight, x + 2, y, width - 5, 1);
      px("#1b1c42", x + Math.floor(width / 2), y, 1, 2);
    }
    px(PALETTE.flower, 99, 149, 3, 2);
    px("#ffd2e4", 100, 148, 1, 1);

    // Dock coming in from the right.
    for (let x = 214; x < W; x += 9) {
      px(PALETTE.post, x + 2, 134, 3, 20);
      px("#1c1a3a", x + 1, 154, 5, 1);
    }
    px(PALETTE.plank, 212, 127, W - 212, 7);
    for (let x = 212; x < W; x += 9) px(PALETTE.plankLight, x, 127, 8, 1);
    for (let x = 220; x < W; x += 9) px(PALETTE.post, x, 128, 1, 6);
    px("#24182a", 212, 134, W - 212, 1);
    return canvas;
  }

  render(seconds) {
    const ctx = this.ctx;
    const cycle = seconds % CYCLE;
    this.fireEvents(cycle);
    ctx.drawImage(this.background, 0, 0);
    this.drawSky(seconds);
    this.drawWater(seconds);
    const scene = this.sceneAt(cycle, seconds);
    this.drawSplashes(seconds);
    if (scene.fish) this.drawSprite(scene.fish.sprite, scene.fish.x, scene.fish.y, scene.fish.flip, scene.fish.scale);
    this.drawFisher(scene);
    this.drawLine(scene);
    if (scene.bobber) this.drawBobber(scene.bobber.x, scene.bobber.y, scene.bobber.sunk);
    if (scene.meter !== undefined) this.drawMeter(scene.meter);
    if (scene.sparkles) this.drawSparkles(seconds);
    this.drawFireflies(seconds);
    this.onFrame(this.expressionAt(cycle, seconds), seconds);
  }

  // What the streamer's face is doing at this point in the loop (facecam.js draws it).
  expressionAt(c, seconds) {
    const talking = [[0.5, 2.2], [36, 37.8], [46.6, 48.6], [60.5, 62]].some(([from, to]) => c >= from && c < to);
    let mood = "neutral";
    if (c >= 15 && c < 18.5) mood = "smile";
    if (c >= 35.5 && c < 46) mood = "nervous";
    if (c >= 41 && c < 42.8) mood = "shocked";
    if (c >= 46 && c < 52) mood = "cheer";
    else if (c >= 52 && c < 61) mood = "smile";
    const blink = mood !== "shocked" && seconds % 4.3 < 0.14;
    return { mood, talking, blink };
  }

  fireEvents(cycle) {
    const previous = this.lastCycleTime;
    for (const [time, name] of TIMELINE) {
      const crossed = previous < cycle ? time > previous && time <= cycle : time > previous || time <= cycle;
      if (crossed && previous >= 0) this.onEvent(name);
    }
    if (previous < 0) this.onEvent("cast");
    this.lastCycleTime = cycle;
  }

  sceneAt(c, seconds) {
    const bob = Math.round(Math.sin(seconds * 2.2) * 0.6);
    const rodRest = { x: 205, y: 82 };
    const scene = { rodTip: rodRest, bobber: { x: REST.x, y: REST.y + bob }, lineSlack: 1 };

    const cast = (start) => {
      const t = clamp01((c - start) / 1.6);
      const swing = t < 0.35 ? -ease(t / 0.35) : -1 + ease((t - 0.35) / 0.65) * 1;
      scene.rodTip = { x: rodRest.x + swing * -22, y: rodRest.y + swing * 10 };
      if (t < 0.35) {
        scene.bobber = { ...scene.rodTip };
      } else {
        const flight = ease((t - 0.35) / 0.65);
        scene.bobber = { x: lerp(scene.rodTip.x, REST.x, flight), y: lerp(scene.rodTip.y, REST.y, flight) - Math.sin(flight * Math.PI) * 26 };
        if (flight > 0.98) this.splash(REST.x, REST.y, seconds, 3);
      }
    };

    if (c < 1.6) cast(0);
    else if (c >= 18.5 && c < 20.1) cast(18.5);

    const nibble = (start) => c >= start && c < start + 1.4 && Math.floor((c - start) * 5) % 2 === 0;
    if (nibble(8) || nibble(27) || nibble(33) || nibble(34.2)) scene.bobber.y += 2;

    // Small catch: a quick reel, the fish flips to the hands, then back in.
    if (c >= 13 && c < 15) {
      const t = (c - 13) / 2;
      scene.rodTip = { x: rodRest.x + 6, y: rodRest.y + 8 + Math.round(Math.sin(c * 20)) };
      scene.bobber = { x: lerp(REST.x, REST.x + 40, t), y: REST.y + 2 };
      scene.lineSlack = 0;
    } else if (c >= 15 && c < 18.5) {
      scene.bobber = null;
      scene.rodTip = { x: rodRest.x + 14, y: rodRest.y + 4 };
      const flight = clamp01((c - 15) / 0.8);
      const from = { x: REST.x + 40, y: REST.y };
      const back = clamp01((c - 18) / 0.5);
      const at = back > 0
        ? { x: lerp(HANDS.x - 30, REST.x + 20, back), y: lerp(HANDS.y - 8, REST.y, back) - Math.sin(back * Math.PI) * 12 }
        : { x: lerp(from.x, HANDS.x - 30, ease(flight)), y: lerp(from.y, HANDS.y - 8, ease(flight)) - Math.sin(flight * Math.PI) * 18 };
      scene.fish = { sprite: BLUEGILL, x: Math.round(at.x), y: Math.round(at.y), flip: false };
      if (back >= 1) this.splash(REST.x + 20, REST.y, seconds, 4);
    }

    // The big one: plunge, a long fight, a leap, the catch, the release.
    if (c >= 35.5 && c < 46) {
      const t = (c - 35.5) / 10.5;
      const tug = Math.sin(c * 7) * 3 + Math.sin(c * 2.3) * 4;
      scene.rodTip = { x: rodRest.x - 8 - Math.round(tug / 2), y: rodRest.y + 14 + Math.round(Math.abs(tug)) };
      scene.bobber = { x: Math.round(REST.x + Math.sin(c * 1.3) * 12 + t * 30), y: REST.y + 3, sunk: true };
      scene.lineSlack = 0;
      scene.meter = clamp01(0.55 + Math.sin(c * 1.7) * 0.25 + Math.sin(c * 5.1) * 0.12);
      if (Math.floor(c * 3) !== Math.floor((c - 1 / 60) * 3) && Math.random() < 0.6) this.splash(scene.bobber.x, REST.y + 1, seconds, 2);
      if (c >= 41 && c < 42.6) {
        const leap = (c - 41) / 1.6;
        scene.fish = { sprite: KOI, x: scene.bobber.x - 8, y: Math.round(REST.y - 4 - Math.sin(leap * Math.PI) * 22), flip: false };
        if (leap > 0.95) this.splash(scene.bobber.x, REST.y, seconds, 7);
      }
    } else if (c >= 46 && c < 60) {
      scene.bobber = null;
      scene.rodTip = { x: rodRest.x + 16, y: rodRest.y + 2 };
      const flight = ease(clamp01((c - 46) / 1.2));
      const from = { x: REST.x + 30, y: REST.y };
      const to = { x: HANDS.x - 40, y: HANDS.y - 22 };
      scene.fish = { sprite: KOI, x: Math.round(lerp(from.x, to.x, flight)), y: Math.round(lerp(from.y, to.y, flight) - Math.sin(flight * Math.PI) * 30), flip: false, scale: flight > 0.6 ? 2 : 1 };
      if (c < 46.1) this.splash(from.x, REST.y, seconds, 9);
      if (c > 47.2) {
        scene.fish.y += Math.round(Math.sin(c * 3));
        scene.sparkles = true;
      }
    } else if (c >= 60 && c < 61.2) {
      scene.bobber = null;
      const t = ease((c - 60) / 1.2);
      const from = { x: HANDS.x - 40, y: HANDS.y - 22 };
      scene.fish = { sprite: KOI, x: Math.round(lerp(from.x, REST.x + 26, t)), y: Math.round(lerp(from.y, REST.y - 2, t) - Math.sin(t * Math.PI) * 16), flip: true, scale: t < 0.4 ? 2 : 1 };
      if (t >= 0.97) this.splash(REST.x + 30, REST.y, seconds, 8);
    } else if (c >= 61.2) {
      scene.bobber = null;
    }
    return scene;
  }

  px(color, x, y, w = 1, h = 1) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  drawSky(seconds) {
    for (const star of this.stars) {
      const glow = Math.sin(seconds * 1.6 + star.phase);
      if (glow > -0.3) this.px(glow > 0.7 ? "#ffffff" : PALETTE.star, star.x, star.y);
    }
  }

  drawWater(seconds) {
    for (const line of this.shimmer) {
      const t = (Math.sin(seconds * 0.9 + line.phase) + 1) / 2;
      if (t > 0.35) this.px(PALETTE.shimmer, line.x + Math.round(t * 3), line.y, line.length, 1);
    }
    // The sun's reflection, a column of dashes that wavers.
    for (let row = 0; row < 15; row += 1) {
      const y = HORIZON + 2 + row * 3;
      const width = Math.max(2, 18 - row + Math.round(Math.sin(seconds * 2 + row) * 3));
      const x = 104 - width / 2 + Math.round(Math.sin(seconds * 1.3 + row * 0.7) * 2);
      this.px(row < 5 ? PALETTE.streak[1] : PALETTE.streak[0], x, y, width, 1);
    }
  }

  drawFisher(scene) {
    const x = 240;
    const y = 104;
    this.px(PALETTE.boots, x + 2, y + 23, 3, 6);
    this.px(PALETTE.boots, x + 6, y + 23, 3, 5);
    this.px(PALETTE.coatDark, x, y + 18, 12, 6);
    this.px(PALETTE.coat, x + 1, y + 8, 10, 12);
    this.px(PALETTE.coatDark, x + 1, y + 16, 10, 1);
    this.px(PALETTE.skin, x + 3, y + 3, 6, 6);
    this.px("#2b2230", x + 4, y + 5, 1, 1);
    this.px(PALETTE.hat, x - 1, y + 2, 14, 2);
    this.px(PALETTE.hat, x + 2, y - 2, 8, 4);
    this.px(PALETTE.hatBand, x + 2, y + 1, 8, 1);
    // Arm reaching to the rod grip.
    this.px(PALETTE.coat, x - 4, y + 11, 6, 3);
    this.px(PALETTE.skin, x - 6, y + 11, 3, 3);
    // Rod from the grip to the tip.
    const grip = { x: x - 5, y: y + 12 };
    this.drawSegment(grip, scene.rodTip, PALETTE.rod);
  }

  drawSegment(from, to, color) {
    const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      this.px(color, Math.round(lerp(from.x, to.x, t)), Math.round(lerp(from.y, to.y, t)));
    }
  }

  drawLine(scene) {
    if (!scene.bobber) return;
    const from = scene.rodTip;
    const to = scene.bobber;
    const sag = scene.lineSlack ? 10 : 2;
    const steps = Math.ceil(Math.abs(to.x - from.x) + Math.abs(to.y - from.y));
    for (let step = 0; step <= steps; step += 2) {
      const t = step / steps;
      const x = lerp(from.x, to.x, t);
      const y = lerp(from.y, to.y, t) + Math.sin(t * Math.PI) * sag;
      this.px(PALETTE.line, x, y);
    }
  }

  drawBobber(x, y, sunk) {
    this.px(PALETTE.ripple, x - 4, y + 2, 9, 1);
    if (sunk) {
      this.px(PALETTE.ripple, x - 7, y + 1, 3, 1);
      this.px(PALETTE.ripple, x + 5, y + 1, 3, 1);
      return;
    }
    this.px(PALETTE.bobberTop, x - 1, y - 2, 3, 2);
    this.px(PALETTE.bobberBottom, x - 1, y, 3, 2);
  }

  drawMeter(value) {
    const x = 228;
    const y = 90;
    this.px(PALETTE.meterFrame, x - 1, y - 1, 34, 5);
    const color = value > 0.78 ? "#ea5a52" : value > 0.6 ? "#f2c24d" : "#7fd27a";
    this.px(color, x, y, Math.round(32 * value), 3);
  }

  drawSprite(rows, x, y, flip, scale = 1) {
    rows.forEach((row, rowIndex) => {
      for (let column = 0; column < row.length; column += 1) {
        const key = row[flip ? row.length - 1 - column : column];
        if (key !== ".") this.px(SPRITE_COLORS[key], x + column * scale, y + rowIndex * scale, scale, scale);
      }
    });
  }

  splash(x, y, seconds, size) {
    if (this.splashes.some((splash) => Math.abs(splash.x - x) < 3 && seconds - splash.at < 0.3)) return;
    this.splashes.push({ x, y, at: seconds, size });
  }

  drawSplashes(seconds) {
    this.splashes = this.splashes.filter((splash) => seconds - splash.at < 1.2);
    for (const splash of this.splashes) {
      const t = (seconds - splash.at) / 1.2;
      const radius = Math.round(2 + t * splash.size * 1.6);
      this.px(PALETTE.ripple, splash.x - radius, splash.y + 1, 2, 1);
      this.px(PALETTE.ripple, splash.x + radius - 1, splash.y + 1, 2, 1);
      if (t < 0.45) {
        for (let drop = -2; drop <= 2; drop += 1) {
          this.px(PALETTE.splash, splash.x + drop * Math.ceil(splash.size / 2), splash.y - Math.round(Math.sin(t / 0.45 * Math.PI) * splash.size) + Math.abs(drop));
        }
      }
    }
  }

  drawSparkles(seconds) {
    for (let index = 0; index < 6; index += 1) {
      const angle = seconds * 1.4 + index * 1.05;
      const x = HANDS.x - 24 + Math.cos(angle) * 24;
      const y = HANDS.y - 16 + Math.sin(angle) * 12;
      if (Math.sin(seconds * 6 + index) > 0) {
        this.px("#fff3c4", x, y);
        this.px("#fff3c4", x - 1, y);
        this.px("#fff3c4", x + 1, y);
        this.px("#fff3c4", x, y - 1);
        this.px("#fff3c4", x, y + 1);
      }
    }
  }

  drawFireflies(seconds) {
    for (const fly of this.fireflies) {
      const x = (fly.x + seconds * fly.speed * 6) % W;
      const y = fly.y + Math.sin(seconds * fly.speed + fly.phase) * 4;
      if (Math.sin(seconds * 2 + fly.phase) > 0.1) this.px(PALETTE.firefly, x, y);
    }
  }
}
