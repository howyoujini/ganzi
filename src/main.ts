import type { Spirit } from "./3d/Spirit";
import { HillScene, warmUp } from "./2027/HillScene";
import type { Painter } from "./2027/Painter";
import { paletteAt } from "./2027/palette";
import { TapeUI } from "./2027/TapeUI";
import { type Body, CHANGE_MS, CLOCK_AT } from "./change";
import { type Look, lookAt, type Pins, readPins, tidy, writePins } from "./look";
import { ClockUI } from "./ui/ClockUI";
import { Poster } from "./ui/Poster";
import { ZodiacPicker } from "./ui/ZodiacPicker";
import { now } from "./utils/now";
import { animalOf, colorOf } from "./zodiac";

/** 띠마다 그림도 시계 틀도 따로 있다. 말은 점으로 달리고, 양은 솜뭉치로 언덕을 걷는다. */
interface Show {
  /** 끊김 없이 나타날 준비가 끝나는 때 */
  ready: Promise<unknown>;
  /** 나타난다. 다른 띠에서 넘어왔으면 last의 몸에서 변신한다. */
  enter(arriving: boolean, last?: Show): void;
  /** 1초마다, 그리고 고른 것이 바뀔 때마다 지금 그려야 할 모습을 받는다. */
  update(look: Look): void;
  /** look의 모습인 채로 next로 변신한다. */
  leave(look: Look, next: Show): void;
  /** 재킷을 입힐 말의 몸 */
  body?(): Body | undefined;
  destroy(): void;
}

const root = document.getElementById("container");
if (!root) {
  throw new Error("Container element not found");
}
const container = root;

let pins: Pins = {};
/** 다음 프레임에 다시 봐야 하는지. 아니면 초가 바뀔 때까지 쉰다 */
let stale = true;
let second = 0;
/** 한 번에 한 번씩만 바뀐다. 그 사이에 고른 띠는 끝나고 이어서 바뀐다 */
let changing = false;
let composing = false;

const poster = new Poster(container);
const picker = new ZodiacPicker(container, pin, () => poster.open());
pin(readPins(window.location.search, now()));
let look = lookAt(pins, now());
let shown = look.animal;
let show = open(true);
show.ready.then(() => show.enter(false), console.error);
// 고를 준비를 하면 아직 받지 않은 띠를 미리 받아 둔다
container.addEventListener("beforetoggle", getReady, { capture: true, once: true });
frame();

/** 그림은 언제나 지금에서 나온다. 해가 바뀌면 고르지 않아도 띠가 바뀐다. */
function frame(): void {
  requestAnimationFrame(frame);
  const time = now();
  const tick = Math.floor(time.getTime() / 1000);
  if (tick === second && !stale && composing === poster.isOpen) return;
  composing = poster.isOpen;
  second = tick;
  stale = false;
  look = lookAt(pins, time);
  if (look.animal !== shown && !changing) change();
  show.update(look);
  picker.show(look, pins);
  poster.show(look);
  const title = `The ${colorOf(look.color).en} ${animalOf(look.animal).en}`;
  if (document.title !== title) document.title = title;
}

/** 다음 띠가 준비될 때까지 지금 띠가 계속 움직이고, 둘이 겹쳐서 하나의 이야기로 바뀐다. */
async function change(): Promise<void> {
  changing = true;
  shown = look.animal;
  const last = show;
  const next = open(false);
  try {
    await next.ready;
    last.leave(look, next);
    next.enter(true, last);
    show = next;
    stale = true;
    await new Promise((done) => setTimeout(done, CHANGE_MS));
    last.destroy();
  } catch (error) {
    console.error("Failed to change the animal:", error);
  }
  changing = false;
  stale = true;
}

function getReady(): void {
  import("./3d/Spirit").catch(() => {}); // 고를 때 다시 받는다
  warmUp().catch(() => {}); // WebGL2가 없으면 장면을 열 때 알린다
}

/** 고른 값만 고정하고 주소에 남긴다. */
function pin(next: Pins): void {
  pins = tidy(next, now());
  stale = true;
  const query = writePins(window.location.search, pins);
  const { pathname, hash } = window.location;
  window.history.replaceState(null, "", `${pathname}${query && `?${query}`}${hash}`);
}

/** 밝기를 뒤집는다. 뒤집은 결과가 지금의 낮밤과 같으면 고정을 풀고 다시 흐르게 둔다. */
function toggleTheme(): void {
  const dark = !look.dark;
  const theme = dark ? "dark" : "light";
  pin({ ...pins, theme: lookAt({}, now()).dark === dark ? undefined : theme });
}

function open(first: boolean): Show {
  return look.animal === "sheep" ? openSheep(first) : openHorse(first);
}

function openHorse(first: boolean): Show {
  let horse: Spirit | null = null;
  let ui: ClockUI | null = null;
  const showUI = () => {
    ui = new ClockUI(
      container,
      toggleTheme,
      now().getFullYear() < 2027
        ? () => pin({ ...pins, date: new Date(2027, 0, 1), animal: undefined })
        : undefined,
    );
  };
  // 처음에는 그림을 받는 동안에도 시각을 보여준다
  if (first) showUI();

  // 말을 고르기 전에는 Three.js를 내려받지 않는다
  const ready = import("./3d/Spirit").then(({ Spirit }) => {
    horse = new Spirit(container, look, first);
    return horse.ready;
  });

  return {
    ready,
    enter(arriving) {
      if (arriving) {
        showUI();
        ui?.fadeIn(CHANGE_MS - 900);
      }
      horse?.start(arriving);
      setTimeout(getReady, CHANGE_MS * 2);
    },
    update(look) {
      ui?.setDark(look.dark);
      ui?.update(look.date, look.feast?.name);
      horse?.setLook(look, composing);
    },
    leave() {
      ui?.fadeOut();
      horse?.leave();
    },
    body: () => horse?.body,
    destroy: () => horse?.destroy(),
  };
}

function openSheep(first: boolean): Show {
  let ui: TapeUI | null = null;
  let scene: HillScene | null = null;
  let painter: Painter | null = null;
  let timer = 0;
  const showUI = () => {
    ui = new TapeUI(container, toggleTheme);
    stale = true;
  };
  // 처음에는 셰이더를 번역하는 동안에도 하늘과 언덕의 빛, 날짜를 보여준다
  if (first) {
    showUI();
    const { sky, horizon, far, mid, front } = paletteAt(look.color, look.night, Number(look.moon));
    const stops = [sky, horizon, far, mid, front].map(
      (color, i) => `rgb(${color.map((v) => Math.round(v * 255))}) ${[10, 56, 63, 72, 80][i]}%`,
    );
    container.style.background = `linear-gradient(${stops})`;
  }
  const ready = warmUp().then(
    (made) => {
      painter = made;
    },
    (error) => {
      // WebGL2가 없는 기기에서는 글자로 시각을 보여준다
      console.error("Failed to start the hill scene:", error);
      container.classList.add("y27-plain");
    },
  );

  return {
    ready,
    enter(arriving, last) {
      if (painter) scene = new HillScene(container, painter, look, arriving, last?.body);
      if (ui) {
        const fade = painter?.canvas.animate({ opacity: [0, 1] }, 300);
        const clear = () => container.style.removeProperty("background");
        if (fade) fade.onfinish = clear;
        else clear();
        return;
      }
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (scene && arriving && !still) timer = window.setTimeout(showUI, CLOCK_AT * 1000);
      else showUI();
    },
    update(look) {
      scene?.setLook(look, composing);
      ui?.setThread(colorOf(look.color).thread);
      ui?.setNight(look.dark);
      ui?.update(look.date, look.feast);
    },
    leave(look, next) {
      clearTimeout(timer);
      ui?.fadeOut();
      container.classList.remove("y27-plain");
      scene?.leave(look, next.body);
    },
    destroy: () => scene?.destroy(),
  };
}
