// The "cozycast" facecam: Bop's bobblehead at its laptop, framed like a
// webcam. fishing-stream.js reports the streamer's mood every frame. face.js
// draws the matching expression over the painted face, and the springy neck
// adds a small reaction on top.

import { loadBobblehead } from "./bobblehead.js?v=3";
import { addFace } from "./face.js?v=24";

const FRAMING = { viewHeight: 0.64, eye: [-2.6, 2.6, 10.5], target: [0, 0.15, 0] };
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Head poses per mood, in radians (lift in model units). Kept small: the face
// does the reacting, the spring just makes changes land with a little bounce.
const MOODS = {
  neutral: (t, talking) => ({
    pitch: 0.05 + (talking ? 0.025 * Math.sin(t * 7.5) : 0),
    roll: 0.02 * Math.sin(t * 0.7),
    yaw: 0.06 * Math.sin(t * 0.45),
    lift: 0,
  }),
  smile: (t) => ({ pitch: 0.03 + 0.03 * Math.sin(t * 4.2), roll: 0.06, yaw: -0.03, lift: 0.004 }),
  nervous: (t) => ({ pitch: 0.12, roll: 0.012 * Math.sin(t * 23), yaw: 0, lift: -0.006 }),
  shocked: () => ({ pitch: -0.16, roll: -0.03, yaw: 0, lift: 0.025 }),
  cheer: (t) => ({
    pitch: 0.1 * Math.sin(t * 9),
    roll: 0.06 * Math.sin(t * 4.5),
    yaw: 0.04 * Math.sin(t * 2.2),
    lift: 0.012 * Math.abs(Math.sin(t * 9)),
  }),
};

// Mouth flaps while talking, at an uneven rhythm so it reads as speech.
const mouthOpenAt = (t) => Math.sin(t * 13) + 0.6 * Math.sin(t * 7.3) > 0.2;

const facecam = document.querySelector("[data-facecam]");
facecam.hidden = true;

loadBobblehead(facecam.querySelector("canvas"), FRAMING)
  .then((figure) => {
    const face = addFace(figure.headMesh, figure.render);
    let last = performance.now();
    window.demoFacecam = {
      update({ mood, talking, blink }, seconds) {
        const now = performance.now();
        const elapsed = Math.min(0.05, (now - last) / 1000);
        last = now;
        const known = MOODS[mood] ? mood : "neutral";
        face.show({ mood: known, mouthOpen: talking && mouthOpenAt(seconds), blink: Boolean(blink) });
        figure.pose(MOODS[known](seconds, talking), 0, reduceMotion ? 0 : elapsed);
      },
    };
    window.demoFacecam.update({ mood: "neutral", talking: false, blink: false }, 0);
    facecam.hidden = false;
  })
  .catch((error) => {
    // No WebGL or the model failed to load: the stream runs without a cam.
    console.warn("[Danmaku demo] Facecam unavailable", error);
  });
