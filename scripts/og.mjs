// 공유 이미지의 밑그림을 찍는다: 계절마다 한 장, 공휴일마다 한 장.
// 해가 바뀌기 전에 한 번 돌린다: pnpm dev를 켜 두고 `node scripts/og.mjs 2027`
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { feastOn } from "../src/feasts.ts";

const year = Number(process.argv[2]);
const base = process.argv[3] ?? "http://localhost:5173";
const only = process.argv.slice(4); // 몇 장만 다시 찍을 때: 2026-12-31 winter
if (!year) throw new Error("usage: node scripts/og.mjs 2027 [http://localhost:5173] [YYYY-MM-DD ...]");
const CHROME =
  process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const pad = (n) => String(n).padStart(2, "0");

const all = [
  ["spring", `${year}-04-06`],
  ["summer", `${year}-07-06`],
  ["autumn", `${year}-10-20`],
  ["winter", `${year}-01-12`],
];
for (let day = 1; day <= 366; day++) {
  const date = new Date(year, 0, day);
  const key = `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  if (date.getFullYear() === year && feastOn(date)) all.push([key, key]);
}
const shots = only.length
  ? only.map((name) => all.find(([key]) => key === name) ?? [name, name])
  : all;

const profile = mkdtempSync(join(tmpdir(), "og-"));
const chrome = spawn(CHROME, [
  "--headless=new",
  "--use-angle=metal",
  "--enable-gpu",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--disk-cache-size=1",
  "--disable-component-update",
  "--disable-background-networking",
  "--disable-gpu-shader-disk-cache",
  "about:blank",
]);
const address = await new Promise((resolve) => {
  chrome.stderr.on("data", (text) => {
    const found = String(text).match(/ws:\S+/);
    if (found) resolve(new URL(found[0]));
  });
});

// --- 아래 두 함수는 페이지 안에서 돈다. 사이트의 장면을 그대로 쓰되, 년도와 동물이 꽉 차게 다시 놓는다

const source = (file) =>
  performance.getEntriesByType("resource").find(({ name }) => name.includes(file)).name;

/** 양털 년도가 폭을 채우고, 큰 양 세 마리가 그 앞에 선다 */
async function sheep(year) {
  const { HillScene } = await import(source("/2027/HillScene.ts"));
  const { drawTime } = await import(source("/2027/numerals.ts"));
  const scene = HillScene.prototype;
  const [WIDTH, HEIGHT] = [1200, 630];
  const SCALE = 3.85;
  scene.setTime = function () {
    if (this.time === year) return;
    this.time = year;
    this.digitMix = 1;
    const ctx = this.digits.getContext("2d");
    // drawTime의 포스터 배치에서 거꾸로 셈한, 숫자 한 칸이 SCALE이 되는 화면
    const [w, h] = [(SCALE * 270) / 0.74, (SCALE * 100) / 0.2];
    ctx.setTransform(1, 0, 0, 1, (WIDTH - w) / 2, 258 - h * 0.21);
    this.digitScale = drawTime(ctx, year, w + 1, h + 1, true);
    this.painter.swap("uDigitsFrom", "uDigitsTo");
    this.painter.setImage("uDigitsTo", this.digits);
  };
  Object.defineProperty(scene, "groundBase", { get: () => 548 });
  scene.orbAt = function () {
    const { star } = this.signs;
    return star > 0.5 ? [1090, HEIGHT - 90, 9, star] : [WIDTH / 2, HEIGHT - 330, 230, 0];
  };
  scene.herd = function () {
    this.flock.clear();
    this.signs.plain = 1; // 크게 보면 튀는 목도리, 꽃, 낙엽, 땀은 뺀다
    [190, 600, 1010].forEach((x, i) => {
      // 어린이날에는 한 마리가 새끼 양이다
      const scale = 5.3 * (i === 2 && this.signs.young > 0.5 ? 0.62 : 1);
      this.flock.set(i, { x: x - 12, y: 606, tilt: 0, scale, stride: 0.6 + i * 2.1 });
    });
  };
}

/** 노을 위에 시계와 같은 글자로 년도를 크게 쓰고, 그 앞을 말이 가로질러 달린다 */
async function horse(year) {
  const { Spirit } = await import(source("/3d/Spirit.ts"));
  const { paletteAt } = await import(source("/2027/palette.ts"));
  const { backdrop } = Spirit.prototype;
  const spirit = await new Promise((resolve) => {
    Spirit.prototype.backdrop = function () {
      backdrop.call(this);
      resolve(this);
    };
  });
  // 점 사이가 벌어지지 않도록 다가가지 않고, 촘촘히 그린 그림을 통째로 키운다
  spirit.strain.feel = () => false;
  spirit.renderer.setPixelRatio(3);
  spirit.onResize();
  // 크게 키운 눈송이는 얼룩처럼 보여서 뺀다
  const { air } = spirit;
  const render = air.render.bind(air);
  air.render = (...all) => render(...all.with(4, -1));
  // 흰 종이를 걷어 내고 말만 남긴다
  document.body.insertAdjacentHTML(
    "beforeend",
    '<svg width="0" height="0"><filter id="cut" color-interpolation-filters="sRGB"><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -9 0 9"/><feComponentTransfer><feFuncG type="gamma" exponent="1.5"/><feFuncB type="gamma" exponent="1.5"/></feComponentTransfer></filter></svg>',
  );
  const { style } = spirit.renderer.domElement;
  style.cssText +=
    ";position:absolute;inset:0;transform-origin:545px 392px;transform:translate(-5px,150px) scale(2.5);filter:url(#cut)";
  const { sky, horizon, orb } = paletteAt("red", 0, 0);
  const rgb = (color) => `rgb(${color.map((v) => Math.round(v * 255))})`;
  const { container } = spirit;
  container.style.background = `radial-gradient(60% 70% at 50% 85%, ${rgb(orb)}, transparent), linear-gradient(${rgb(sky)}, ${rgb(horizon)} 85%)`;
  container.insertAdjacentHTML(
    "afterbegin",
    `<b style="display:block !important;position:absolute;left:0;right:0;top:-60px;text-align:center;text-indent:0.13em;font:400 500px/1 'Cormorant Garamond', Georgia, serif;letter-spacing:0.13em;color:#2a2a2a">${year}</b>`,
  );
}

async function shoot([name, date]) {
  const page = await (
    await fetch(`http://${address.host}/json/new?about:blank`, { method: "PUT" })
  ).json();
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve) => {
    socket.onopen = resolve;
  });
  let id = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const { id, result } = JSON.parse(data);
    waiting.get(id)?.(result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      waiting.set(++id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send("Emulation.setDeviceMetricsOverride", {
    width: 1200,
    height: 630,
    deviceScaleFactor: 2, // 점이 화면에서처럼 촘촘하게 찍히도록 크게 그려 줄인다
    mobile: false,
  });
  await send("Page.navigate", { url: `${base}/?at=${date}T14:00:10&theme=light` });
  const pose = date < "2027" ? horse : sheep;
  await new Promise((resolve) => setTimeout(resolve, date < "2027" ? 6000 : 2500));
  const day = new Date(`${date}T12:00:00`);
  const weekday = day.toLocaleDateString("en-US", { weekday: "short" });
  // 평일의 날짜는 api/og.ts가 같은 자리에 그날 적는다
  const text =
    name === date
      ? [`${date.slice(5).replace("-", ".")} ${weekday}`, feastOn(day)?.name].filter(Boolean).join("  ")
      : "";
  const { exceptionDetails } = await send("Runtime.evaluate", {
    awaitPromise: true,
    expression: `(async () => {
      const source = ${source};
      await (${pose})("${date.slice(0, 4)}");
      document.head.insertAdjacentHTML("beforeend", "<style>#container > :not(canvas) { display: none !important }</style>");
      document.body.insertAdjacentHTML("beforeend", \`<p style="position:fixed;z-index:9;top:18px;left:0;right:0;margin:0;text-align:center;white-space:pre;font:600 26px/32px 'Pretendard Variable', Pretendard, sans-serif;color:#2a0f14">${text}</p>\`);
      await document.fonts.ready;
    })()`,
  });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const { data } = await send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 84,
    clip: { x: 0, y: 0, width: 1200, height: 630, scale: 0.5 },
  });
  writeFileSync(new URL(`../public/og/${name}.jpg`, import.meta.url), Buffer.from(data, "base64"));
  await send("Page.close");
}

mkdirSync(new URL("../public/og", import.meta.url), { recursive: true });
// 뒤에 있는 탭은 그림을 멈추므로 한 장씩 찍는다
for (const shot of shots) await shoot(shot);
console.log(`${shots.length} images`);
chrome.once("exit", () => rmSync(profile, { recursive: true, force: true, maxRetries: 5 }));
chrome.kill();
