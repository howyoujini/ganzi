import type { Spirit } from "./3d/Spirit";
import { type Handoff, HillScene, UI_AT_MS, warmUp } from "./2027/HillScene";
import { TapeUI } from "./2027/TapeUI";
import { type Look, lookAt, type Pins, readPins, tidy, writePins } from "./look";
import { ClockUI } from "./ui/ClockUI";
import { ZodiacPicker } from "./ui/ZodiacPicker";
import { now } from "./utils/now";
import { animalOf, colorOf } from "./zodiac";

/** 띠마다 그림도 시계 틀도 따로 있다. 말은 점으로 달리고, 양은 솜뭉치로 언덕을 걷는다. */
interface Show {
  /** 매 프레임, 지금 그려야 할 모습을 받는다. */
  update(look: Look): void;
  /** 물러나면서, 다음 띠가 이어받을 모습을 남긴다. */
  leave(): Handoff | undefined;
}

const root = document.getElementById("container");
if (!root) {
  throw new Error("Container element not found");
}
const container = root;

let pins: Pins = {};
/** 앞 장면이 다 사라진 뒤에 할 정리. 그 전에 또 바뀌면 바로 한다. */
let cleanUp: (() => void) | null = null;

const picker = new ZodiacPicker(container, pin);
pin(readPins(window.location.search, now()));
let look = lookAt(pins, now());
let show = open(look);
frame();

/** 그림은 언제나 지금에서 나온다. 해가 바뀌면 고르지 않아도 띠가 바뀐다. */
function frame(): void {
  requestAnimationFrame(frame);
  const next = lookAt(pins, now());
  if (next.animal !== look.animal) {
    cleanUp?.();
    show = open(next, show.leave());
  }
  look = next;
  show.update(look);
  picker.show(look, pins);
  const title = `The ${colorOf(look.color).en} ${animalOf(look.animal).en}`;
  if (document.title !== title) document.title = title;
}

/** 고른 값만 고정하고 주소에 남긴다. */
function pin(next: Pins): void {
  pins = tidy(next, now());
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

function open(look: Look, handoff?: Handoff): Show {
  return look.animal === "sheep" ? openSheep(look, handoff) : openHorse();
}

function later(work: () => void, ms: number): void {
  const run = () => {
    clearTimeout(timer);
    cleanUp = null;
    work();
  };
  const timer = setTimeout(run, ms);
  cleanUp = run;
}

function openHorse(): Show {
  let horse: Spirit | null = null;
  let left = false;
  const ui = new ClockUI(
    container,
    toggleTheme,
    now().getFullYear() < 2027
      ? () => pin({ ...pins, date: new Date(2027, 0, 1), animal: undefined })
      : undefined,
  );

  // 말을 고르기 전에는 Three.js와 말 모델을 내려받지 않는다
  import("./3d/Spirit").then(({ Spirit }) => {
    if (left) return;
    horse = new Spirit(container, look);
    horse.ready.then(warmUp);
  });

  return {
    update(look) {
      ui.setDark(look.dark);
      ui.update(look.date, look.feast?.name);
      horse?.setLook(look);
    },
    leave() {
      left = true;
      ui.fadeOut();
      const last = horse;
      if (!last) return undefined;
      const rgb = (n: number): [number, number, number] => [
        (n >> 16) / 255,
        ((n >> 8) & 255) / 255,
        (n & 255) / 255,
      ];
      const handoff = { horse: last.freeze(), coat: rgb(last.coat), paper: rgb(last.paper) };
      // 새 캔버스가 말을 완전히 덮은 뒤에 치운다
      later(() => last.destroy(), 1500);
      return handoff;
    },
  };
}

function openSheep(look: Look, handoff?: Handoff): Show {
  let ui: TapeUI | null = null;
  let left = false;

  let scene: HillScene | null = null;
  try {
    scene = new HillScene(container, look, handoff);
  } catch (error) {
    // WebGL2가 없는 기기에서는 글자로 시각을 보여준다
    console.error("Failed to start the hill scene:", error);
    container.classList.add("y27-plain");
  }

  const showUI = (): void => {
    if (!left) ui = new TapeUI(container, toggleTheme);
  };
  if (scene && handoff) setTimeout(showUI, UI_AT_MS);
  else showUI();

  return {
    update(look) {
      scene?.setLook(look);
      ui?.setThread(colorOf(look.color).thread);
      ui?.setNight(look.dark);
      ui?.update(look.date, look.feast);
    },
    leave() {
      left = true;
      ui?.destroy();
      container.classList.remove("y27-plain");
      const last = scene;
      if (!last) return undefined;
      last.painter.canvas.style.pointerEvents = "none";
      last.painter.canvas.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 900,
        fill: "forwards",
      });
      later(() => last.destroy(), 900);
      return undefined;
    },
  };
}
