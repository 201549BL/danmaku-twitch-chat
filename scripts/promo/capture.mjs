// node capture.mjs <url> <width> <height> <out.png> [waitSeconds] [scale]
// Opens the page in headless Chrome, waits in real time, saves a screenshot.
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const [url, width, height, out, wait = "18", scale = "1"] = process.argv.slice(2);
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--hide-scrollbars", "--remote-debugging-pipe", "--use-angle=swiftshader",
  "--enable-unsafe-swiftshader", `--user-data-dir=${mkdtempSync(join(tmpdir(), "cap-"))}`, `--window-size=${width},${height}`,
], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
const [, , , toChrome, fromChrome] = chrome.stdio;
let id = 0, buffer = "";
const pending = new Map();
fromChrome.on("data", (chunk) => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf("\0")) >= 0) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    pending.get(message.id)?.(message.result);
  }
});
const send = (method, params = {}, sessionId) => new Promise((resolve) => {
  pending.set(++id, resolve);
  toChrome.write(JSON.stringify({ id, method, params, sessionId }) + "\0");
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Emulation.setDeviceMetricsOverride", { width: +width, height: +height, deviceScaleFactor: +scale, mobile: false }, sessionId);
await send("Page.navigate", { url }, sessionId);
await sleep(+wait * 1000);
const { data } = await send("Page.captureScreenshot", { format: "png" }, sessionId);
writeFileSync(out, Buffer.from(data, "base64"));
chrome.kill();
process.exit(0);
