// Draws the facecam's animated face. The model's own face was removed in
// Blender (scripts/make-facecam-model.py), leaving smooth skin; this projects
// a canvas onto that skin from the front, in the head's own space, so the face
// moves with the head and wraps its curve without depending on the model's
// texture layout. facecam.js picks the expression; show() redraws on change.

const SIZE = 512;

export function addFace(headMesh, render) {
  const material = headMesh.material;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");

  // A new texture of the same class as the head's own (the three.js bundle
  // doesn't export Texture). A clone would share the head's image.
  const texture = new material.map.constructor(canvas);
  texture.colorSpace = material.map.colorSpace;
  texture.needsUpdate = true;

  const geometry = headMesh.geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const center = box.getCenter(box.min.clone());
  const size = box.getSize(box.min.clone());

  // The model's parent turns it a quarter, so in mesh space the face looks
  // along +X and up is +Y; the canvas runs along +Z and down -Y.
  const uniforms = {
    uFaceMap: { value: texture },
    uFaceCenter: { value: center },
    uFaceSpan: { value: Math.max(size.y, size.z) },
  };

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFacePosition;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFacePosition = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform sampler2D uFaceMap;
uniform vec3 uFaceCenter;
uniform float uFaceSpan;
varying vec3 vFacePosition;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec3 rel = vFacePosition - uFaceCenter;
  vec2 p = vec2(rel.z, rel.y) / uFaceSpan + 0.5;
  if (rel.x > 0.0 && p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) {
    vec4 face = texture2D(uFaceMap, p);
    diffuseColor.rgb = mix(diffuseColor.rgb, face.rgb, face.a);
  }
}`);
  };
  material.customProgramCacheKey = () => "danmaku-face";
  material.needsUpdate = true;

  let drawn = "";
  return {
    // expression: { mood, mouthOpen, blink }. Redraws only when it changes.
    show(expression) {
      const key = JSON.stringify(expression);
      if (key === drawn) return;
      drawn = key;
      drawFace(context, expression);
      texture.needsUpdate = true;
      render();
    },
  };
}

// Feature positions on the 512px face canvas, measured against the model's
// original painted face so they sit where the eyes and mouth were.
const EYES = [{ x: 172, y: 354 }, { x: 330, y: 355 }];
const BROW_Y = 286;
const MOUTH = { x: 247, y: 456 };
const INK = "#1d1411";
const BROW = "#35200f"; // a shade darker than the hair
// The eyes are drawn this much bigger than the painted ones, to read at
// facecam size.
const EYE_SCALE = 1.2;
const MOUTH_DARK = "#5a1f1c";
const TONGUE = "#e0716b";

function drawFace(c, { mood, mouthOpen, blink }) {
  c.clearRect(0, 0, SIZE, SIZE);
  c.lineCap = "round";
  c.lineJoin = "round";


  if (mood === "smile" || mood === "cheer") blush(c);
  brows(c, mood);
  EYES.forEach((eye, side) => drawEye(c, eye, side, mood, blink));
  drawMouth(c, mood, mouthOpen);
  if (mood === "nervous") sweat(c);
}

function brows(c, mood) {
  c.strokeStyle = BROW;
  c.lineWidth = 19;
  EYES.forEach((eye, side) => {
    const out = side === 0 ? -1 : 1;
    // [inner end lift, outer end lift]: positive is higher on the face.
    const [inner, outer] = {
      neutral: [-4, 2],
      smile: [6, 4],
      nervous: [16, -6],
      shocked: [24, 18],
      cheer: [12, 10],
    }[mood] ?? [0, 0];
    c.beginPath();
    c.moveTo(eye.x - out * 14, BROW_Y - inner);
    c.quadraticCurveTo(eye.x + out * 14, BROW_Y - (inner + outer) / 2 - 8, eye.x + out * 42, BROW_Y - outer);
    c.stroke();
  });
}

function drawEye(c, eye, side, mood, blink) {
  c.save();
  c.translate(eye.x, eye.y);
  c.scale(EYE_SCALE, EYE_SCALE);
  drawEyeShape(c, side, mood, blink);
  c.restore();
}

// One eye, centered on the origin.
function drawEyeShape(c, side, mood, blink) {
  const x = 0;
  const y = 0;
  c.strokeStyle = INK;
  c.fillStyle = INK;
  if (blink && mood !== "shocked") {
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x - 24, y + 2);
    c.quadraticCurveTo(x, y + 9, x + 24, y + 2);
    c.stroke();
    return;
  }
  if (mood === "smile" || mood === "cheer") {
    // Happy closed eyes: ^ ^
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(x - 24, y + 8);
    c.quadraticCurveTo(x, y - 22, x + 24, y + 8);
    c.stroke();
    return;
  }
  const wide = mood === "shocked";
  const rx = wide ? 30 : 27;
  const ry = wide ? 32 : 19;
  c.fillStyle = "#fbf7f2";
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
  // Pupil: looks down at the laptop when calm, small and jittery when nervous.
  const pupil = wide ? 12 : mood === "nervous" ? 10 : 15;
  const look = mood === "neutral" ? 5 : 0;
  c.fillStyle = INK;
  c.beginPath();
  c.arc(x + (side === 0 ? 3 : -3), y + look, pupil, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#fff";
  c.beginPath();
  c.arc(x + (side === 0 ? 3 : -3) - pupil * 0.35, y + look - pupil * 0.4, pupil * 0.36, 0, Math.PI * 2);
  c.fill();
  // Upper lid line.
  c.lineWidth = 6;
  c.beginPath();
  c.ellipse(x, y, rx + 1, ry + 1, 0, Math.PI * 1.08, Math.PI * 1.92);
  c.stroke();
}

function drawMouth(c, mood, open) {
  const { x, y } = MOUTH;
  c.strokeStyle = INK;
  c.lineWidth = 6;
  if (mood === "shocked") {
    // The pog face: a big round O.
    shape(c, () => c.ellipse(x, y + 4, 20, 26, 0, 0, Math.PI * 2), true);
    return;
  }
  if (mood === "cheer" || (mood === "smile" && open)) {
    // Wide open grin.
    const w = mood === "cheer" ? 40 : 30;
    shape(c, () => {
      c.moveTo(x - w, y - 6);
      c.quadraticCurveTo(x, y - 2, x + w, y - 6);
      c.quadraticCurveTo(x + w * 0.7, y + 34, x, y + 34);
      c.quadraticCurveTo(x - w * 0.7, y + 34, x - w, y - 6);
    }, true);
    return;
  }
  if (mood === "nervous") {
    c.beginPath();
    c.moveTo(x - 24, y + 4);
    for (let i = 1; i <= 6; i++) c.lineTo(x - 24 + i * 8, y + 4 + (i % 2 ? -5 : 5));
    c.stroke();
    return;
  }
  if (open) {
    shape(c, () => c.ellipse(x, y + 2, 13, 10, 0, 0, Math.PI * 2), true);
    return;
  }
  // Closed: a small smile.
  c.beginPath();
  c.moveTo(x - (mood === "smile" ? 26 : 18), y - 2);
  c.quadraticCurveTo(x, y + (mood === "smile" ? 16 : 9), x + (mood === "smile" ? 26 : 18), y - 2);
  c.stroke();
}

// A dark open mouth with a tongue at the bottom.
function shape(c, path, tongue) {
  c.save();
  c.beginPath();
  path();
  c.closePath();
  c.fillStyle = MOUTH_DARK;
  c.fill();
  if (tongue) {
    c.clip();
    c.fillStyle = TONGUE;
    c.beginPath();
    c.ellipse(MOUTH.x, MOUTH.y + 34, 26, 16, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
  c.beginPath();
  path();
  c.closePath();
  c.stroke();
}

function blush(c) {
  c.fillStyle = "rgba(240, 110, 110, .45)";
  for (const { x } of EYES) {
    c.beginPath();
    c.ellipse(x + (x < 256 ? -10 : 10), 398, 22, 11, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function sweat(c) {
  const x = EYES[1].x + 58;
  const y = 300;
  c.fillStyle = "#8fd0ff";
  c.strokeStyle = "#3d7fb8";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(x, y - 20);
  c.quadraticCurveTo(x + 14, y + 2, x, y + 10);
  c.quadraticCurveTo(x - 14, y + 2, x, y - 20);
  c.fill();
  c.stroke();
}
