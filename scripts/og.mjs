// 공유 이미지의 밑그림을 찍는다: 계절마다 한 장, 공휴일마다 한 장.
// 해가 바뀌기 전에 한 번 돌린다: pnpm dev를 켜 두고 `node scripts/og.mjs 2027`
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { feastOn } from "../src/feasts.ts";

const year = Number(process.argv[2]);
const base = process.argv[3] ?? "http://localhost:5173";
const only = process.argv[4]; // 하루만 다시 찍을 때: 2026-12-31
if (!year) throw new Error("usage: node scripts/og.mjs 2027 [http://localhost:5173] [YYYY-MM-DD]");
const CHROME =
  process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const pad = (n) => String(n).padStart(2, "0");

const shots = only
  ? [[only, only]]
  : [
      ["spring", `${year}-04-06`],
      ["summer", `${year}-07-06`],
      ["autumn", `${year}-10-20`],
      ["winter", `${year}-01-12`],
    ];
for (let day = 1; !only && day <= 366; day++) {
  const date = new Date(year, 0, day);
  const key = `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  if (date.getFullYear() === year && feastOn(date)) shots.push([key, key]);
}

const profile = mkdtempSync(join(tmpdir(), "og-"));
const chrome = spawn(CHROME, [
  "--headless=new",
  "--use-angle=metal",
  "--enable-gpu",
  "--remote-debugging-port=0",
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "about:blank",
]);
const address = await new Promise((resolve) => {
  chrome.stderr.on("data", (text) => {
    const found = String(text).match(/ws:\S+/);
    if (found) resolve(new URL(found[0]));
  });
});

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
  // 시계가 그 해를 가리키는 시각에 찍는다: 20시 27분
  const at = `${date}T${String(date).slice(0, 2)}:${String(date).slice(2, 4)}:10`;
  await send("Page.navigate", { url: `${base}/?at=${at}&theme=light` });
  await new Promise((resolve) => setTimeout(resolve, date < "2027" ? 9000 : 4500));
  // 평일의 날짜는 api/og.ts가 그날 적는다
  const plain = name === date ? "" : ".y27-label span { visibility: hidden }";
  await send("Runtime.evaluate", {
    expression: `document.head.insertAdjacentHTML("beforeend", "<style>.zodiac-bar { display: none !important } .y27-label { transform: scale(1.3) !important; transition: none !important } ${plain}</style>")`,
  });
  await new Promise((resolve) => setTimeout(resolve, 300));
  const { data } = await send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 80,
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
