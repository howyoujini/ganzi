import { easeSigns, isStill, signsOf } from "../feasts";
import type { Look } from "../look";
import { now } from "../utils/now";
import { type ColorId, colorOf } from "../zodiac";
import { Comb } from "./Comb";
import grainFrag from "./grain.frag";
import { drawTime } from "./numerals";
import { Painter } from "./Painter";
import { hex, mixPalettes, type Palette, paletteAt, type RGB, skyFrom } from "./palette";

type Point = [x: number, y: number];

interface Sheep {
  x: number;
  y: number;
  tilt: number;
  scale: number;
  stride: number;
}

/** 말에서 양으로: 말의 실루엣과 그때의 털색, 배경색에서 시작한다. */
export interface Handoff {
  horse: HTMLCanvasElement;
  coat: RGB;
  paper: RGB;
}

// 자정 전환 시간표(초). 숨 멈춤 → 점이 솜먼지로 흩날림 → 큰 양으로 뭉침 → 그 양이 첫 번째로 울타리를 넘음
const SCATTER_AT = 0.7;
const SHEEP_AT = 2.4;
const LEAVE_AT = 4.3;
const FENCE_AT = 6;
const CLOCK_AT = 6.5;
/** 새 시계 UI가 등장할 시점(ms) */
export const UI_AT_MS = CLOCK_AT * 1000;

const HOP = 0.8;
const MAX_FLOCK = 16;
/** 계절마다 해가 뜨는 높이 */
const SUN_HEIGHT = [0.41, 0.46, 0.4, 0.31];

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** 7초에 한 번 고개를 땅까지 숙였다가 천천히 든다 */
const greet = (beat: number) => smooth(1, 2.6, beat) * (1 - smooth(4.4, 6, beat));
/** 현충일에는 양털도 언덕도 색이 빠진다 */
const faded = (palette: Palette) =>
  Object.fromEntries(
    Object.entries(palette).map(([key, [r, g, b]]) => {
      const grey = r * 0.3 + g * 0.6 + b * 0.1;
      return [key, [grey, grey, grey]];
    }),
  ) as Palette;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let waiting: Painter | null = null;

/** 셰이더 번역은 오래 걸린다. 앞 장면이 움직이는 동안 시켜 두면 바뀌는 순간 멈추지 않는다. */
export function warmUp(): void {
  try {
    waiting ??= new Painter(grainFrag);
  } catch {
    return; // WebGL2가 없으면 장면을 열 때 알린다
  }
  const painter = waiting;
  const practice = () => {
    if (waiting !== painter) return;
    if (!painter.translated) {
      setTimeout(practice, 50);
      return;
    }
    painter.rehearse();
  };
  practice();
}

export class HillScene {
  readonly painter = waiting ?? new Painter(grainFrag);
  private digits = document.createElement("canvas");
  private comb = new Comb();

  private width = 1;
  private height = 1;
  private unit = 1;

  private time = "";
  private color: ColorId;
  private digitScale = 1;
  private digitMix = 1;
  private night: number;
  private moon: number;
  /** 봄, 여름, 가을, 겨울이 섞인 정도 */
  private season: number[];
  /** 추위, 더위, 졸음 */
  private feel: number[];
  /** 공휴일의 그림이 나타난 정도 */
  private signs = signsOf();
  /** 양 떼가 걷는 시각. 멈춰 쉬는 날에는 울타리에 아무도 없는 반 박자에 머문다 */
  private walked = 0;
  /** walked가 실제 시각보다 늦은 정도. 걷는 날에는 늘 정수라서 양은 정각마다 울타리를 넘는다 */
  private lag = 0;
  private halt: number | null = null;
  private scarf: RGB;
  private lastPalette: Palette | null = null;
  private oldPalette: Palette | null = null;
  private dyeing = 1;
  private frameId = 0;

  private handoff: (Handoff & { start: number; age: number }) | null = null;
  private firstSheep = Number.NEGATIVE_INFINITY;
  private hops = new Map<number, number>();
  private flock = new Map<number, Sheep>();

  private pointer: Point | null = null;
  /** 양들이 바라보는 자리와 관심을 둔 정도. 커서가 드나들어도 시선이 튀지 않는다 */
  private gaze: Point = [0, 0];
  private notice = 0;
  private glowX = 0.5;
  private clock = 0;
  private lastFrame = 0;
  private lastStill = "";
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  constructor(
    container: HTMLElement,
    private look: Look,
    handoff?: Handoff,
  ) {
    waiting = null;
    this.painter.start();
    this.color = look.color;
    this.night = look.night;
    this.moon = Number(look.moon);
    this.season = SUN_HEIGHT.map((_, i) => Number(i === look.season));
    this.feel = this.feelGoal(Boolean(handoff));
    this.signs = signsOf(look.feast);
    this.scarf = hex(colorOf(look.color).scarf);
    const { canvas } = this.painter;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none;";
    container.prepend(canvas);

    if (handoff && !this.reducedMotion.matches) {
      const start = now().getTime();
      this.handoff = { ...handoff, start, age: 0 };
      this.firstSheep = Math.round(start / 1000 + FENCE_AT);
      this.painter.setImage("uHorseMap", handoff.horse);
      canvas.animate([{ opacity: 0 }, { opacity: 1 }], SCATTER_AT * 1000);
    }
    this.resize();
    window.addEventListener("resize", this.resize);
    this.listen(canvas);
    this.frameId = requestAnimationFrame(this.frame);
  }

  private feelGoal(arriving = Boolean(this.handoff)): number[] {
    const { cold, heat, sleepy } = this.look.feel;
    // 말에서 막 태어난 양은 눈을 뜨고 있다
    return [cold, heat, arriving ? 0 : sleepy];
  }

  private walk(seconds: number, dt: number): void {
    if (isStill(this.look.feast)) {
      const settled = this.walked === 0 || this.reducedMotion.matches;
      this.halt ??= settled ? Math.floor(seconds) + 0.5 : Math.ceil(this.walked) + 0.5;
      this.walked = settled ? this.halt : lerp(this.walked, this.halt, 1 - Math.exp(-dt * 1.2));
      this.lag = seconds - this.walked;
      return;
    }
    this.halt = null;
    this.lag = this.reducedMotion.matches
      ? 0
      : lerp(this.lag, Math.round(this.lag), 1 - Math.exp(-dt * 1.5));
    this.walked = seconds - this.lag;
  }

  setLook(look: Look): void {
    this.look = look;
    if (look.color === this.color) return;
    this.color = look.color;
    this.oldPalette = this.lastPalette;
    this.dyeing = 0;
  }

  destroy(): void {
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("resize", this.resize);
    this.painter.destroy();
  }

  private resize = (): void => {
    const { canvas } = this.painter;
    this.width = Math.max(1, canvas.clientWidth);
    this.height = Math.max(1, canvas.clientHeight);
    this.unit = Math.min(1.7, Math.max(0.85, Math.min(this.width, this.height) / 520));
    this.digits.width = this.width;
    this.digits.height = this.height;
    this.painter.fit();
    this.time = "";
    this.lastStill = "";
  };

  private listen(target: HTMLCanvasElement): void {
    // 터치는 누른 자리에서 새로 시작해야 앞 손길과 이어지지 않는다
    target.addEventListener("pointerdown", (e) => {
      this.pointer = [e.offsetX, e.offsetY];
      const seconds = now().getTime() / 1000;
      for (const [n, sheep] of this.flock) {
        const near = Math.hypot(sheep.x - e.offsetX, sheep.y - 24 * sheep.scale - e.offsetY);
        if (near < 34 * sheep.scale && !this.hops.has(n)) this.hops.set(n, seconds);
      }
    });
    target.addEventListener("pointermove", (e) => {
      const { width, height } = this;
      if (this.pointer) {
        const [x, y] = this.pointer;
        this.comb.stroke(
          [x / width, 1 - y / height],
          [e.offsetX / width, 1 - e.offsetY / height],
          width / height,
        );
      }
      this.pointer = [e.offsetX, e.offsetY];
    });
    target.addEventListener("pointerleave", () => {
      this.pointer = null;
    });
  }

  // --- 프레임 ---------------------------------------------------------------

  private frame = (ms: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const real = this.lastFrame ? (ms - this.lastFrame) / 1000 : 0;
    this.lastFrame = ms;
    const dt = Math.min(real, 0.05);
    const date = now();
    const look = this.look;
    const season = SUN_HEIGHT.map((_, i) => Number(i === look.season));
    let seconds = now().getTime() / 1000;
    const still = this.reducedMotion.matches;

    if (still) {
      // 움직임을 줄인 환경에서는 1초에 한 번, 정지 화면만 바꾼다
      seconds = Math.floor(seconds);
      const state = [
        seconds,
        look.color,
        look.night,
        look.moon,
        look.season,
        look.feast?.id,
      ].join();
      if (state === this.lastStill) return;
      this.lastStill = state;
      this.night = look.night;
      this.moon = Number(look.moon);
      this.season = season;
      this.feel = this.feelGoal();
      this.signs = signsOf(look.feast);
      this.scarf = hex(colorOf(look.color).scarf);
      this.handoff = null;
    } else {
      this.clock += dt;
      this.painter.adapt(real);
      const ease = 1 - Math.exp(-dt * 4);
      this.night += (look.night - this.night) * ease;
      this.moon += (Number(look.moon) - this.moon) * ease;
      const toward = (values: number[], goal: number[]) =>
        values.map((v, i) => v + (goal[i] - v) * ease);
      this.season = toward(this.season, season);
      this.feel = toward(this.feel, this.feelGoal());
      easeSigns(this.signs, look.feast, ease);
      this.scarf = toward(this.scarf, hex(colorOf(look.color).scarf)) as RGB;
      this.notice += (Number(this.pointer !== null) - this.notice) * (1 - Math.exp(-dt * 8));
      if (this.pointer) {
        const follow = this.notice < 0.15 ? 1 : 1 - Math.exp(-dt * 20);
        this.gaze = this.gaze.map((v, i) => v + ((this.pointer?.[i] ?? v) - v) * follow) as Point;
      }
      const glow = this.pointer ? this.pointer[0] / this.width : 0.5;
      this.glowX += (glow - this.glowX) * (1 - Math.exp(-dt * 3));
      this.comb.relax(dt);
    }

    if (this.handoff) {
      // 전환은 실제 시각을 따라가야 UI 등장 시점과 어긋나지 않는다
      this.handoff.age = seconds - this.handoff.start / 1000;
      if (this.handoff.age > CLOCK_AT + 1.3) this.handoff = null;
    }
    this.walk(seconds, dt);
    this.setTime(date);
    this.dyeing = still ? 1 : Math.min(1, this.dyeing + dt / 0.8);
    this.digitMix = still ? 1 : Math.min(1, this.digitMix + dt / 1.1);
    this.draw(date, seconds);
  };

  private setTime(date: Date): void {
    const time = date.toTimeString().slice(0, 5);
    if (time === this.time) return;
    const ctx = this.digits.getContext("2d");
    if (!ctx) return;
    this.digitMix = this.time ? 0 : 1;
    this.time = time;
    this.digitScale = drawTime(ctx, time, this.width, this.height);
    this.painter.swap("uDigitsFrom", "uDigitsTo");
    this.painter.setImage("uDigitsTo", this.digits);
  }

  // --- 그리기 ---------------------------------------------------------------

  private get groundBase(): number {
    return Math.min(this.height * 0.77, this.height - 80 - 34 * this.unit);
  }

  /** grain.frag의 groundTop과 같은 식이어야 양이 땅을 딛는다 */
  private groundAt(x: number): number {
    const u = x / this.unit;
    return (
      this.groundBase + (Math.sin(u * 0.0085 + 0.6) * 20 + Math.sin(u * 0.019) * 5) * this.unit
    );
  }

  private draw(date: Date, seconds: number): void {
    const { width, height, unit, handoff, comb, painter } = this;
    const target = paletteAt(this.color, this.night, this.moon);
    const dyed = this.oldPalette ? mixPalettes(this.oldPalette, target, this.dyeing) : target;
    this.lastPalette = dyed;
    const { taegeuk, lantern, flower, beam, grey } = this.signs;
    const color = grey > 0.001 ? mixPalettes(dyed, faded(dyed), grey * 0.88) : dyed;
    const age = handoff?.age ?? Number.POSITIVE_INFINITY;
    const drop = 1 - smooth(LEAVE_AT - 0.6, FENCE_AT - 0.3, age);
    // 흩날렸다가 큰 양으로 뭉친다
    const scatter = smooth(SCATTER_AT, SHEEP_AT, age) * (1 - smooth(SHEEP_AT, SHEEP_AT + 1.5, age));
    this.herd(seconds, age);

    painter.setFloats("uComb", comb.columns, comb.rows, comb.data);
    painter.draw({
      uRes: [width, height],
      uTime: this.clock,
      uUnit: unit,
      uNight: this.night,
      uSeason: this.season,
      uFeel: this.feel,
      uScarf: this.scarf,
      uDye: [taegeuk, lantern, flower],
      uBeam: beam,
      uPlain: 1 - Math.max(...Object.values(this.signs)),
      uSky: handoff
        ? skyFrom(
            handoff.paper,
            this.color,
            color.sky,
            this.night,
            smooth(SCATTER_AT, SHEEP_AT + 1, age),
          )
        : color.sky,
      uHorizon: color.horizon,
      uBleed: color.bleed,
      uFar: color.far,
      uMid: color.mid,
      uFront: color.front,
      uWoolDeep: color.woolDeep,
      uWool: color.wool,
      uWoolLight: color.woolLight,
      uWoolShine: color.woolShine,
      uFace: color.face,
      uEye: color.eye,
      uOrb: color.orb,
      uOrbLight: color.orbLight,
      uOrbAt: this.orbAt(date, drop),
      uGlowX: this.glowX,
      uGround: this.groundBase,
      uDrop: drop,
      ...this.flockUniforms(),
      uInk: smooth(SHEEP_AT + 0.5, SHEEP_AT + 1.4, age),
      uDigitScale: this.digitScale,
      uDigitMix: smooth(0, 1, this.digitMix),
      uDigitAmount: smooth(CLOCK_AT - 0.3, CLOCK_AT + 1.2, age),
      uHorse: 1 - smooth(SHEEP_AT, SHEEP_AT + 1.1, age),
      uScatter: scatter,
      uCoat: handoff?.coat ?? color.wool,
    });
  }

  /** 해는 6시에 떠서 18시에 지고, 달은 18시에 떠서 6시에 진다. */
  private orbAt(date: Date, drop: number): number[] {
    const hour = date.getHours() + date.getMinutes() / 60;
    const progress = ((hour + 6) % 12) / 12;
    const sun = SUN_HEIGHT.reduce((sum, height, i) => sum + height * this.season[i], 0);
    const y =
      this.height * (0.74 - Math.sin(progress * Math.PI) * lerp(sun, 0.41, this.moon) + drop);
    const { sun: first, moon: full, star } = this.signs;
    const special = first + full;
    // 첫 해는 언덕에 반쯤 걸리고, 보름달은 양 떼 뒤에 가득 찬다
    const low = this.groundBase - (first * 74 + full * 150) * this.unit + this.height * drop;
    const x = lerp(0.1 + 0.8 * progress, 0.5, special);
    // 세로 화면에서는 두 줄로 쌓인 숫자의 어깨 위에 뜬다
    const high = this.width < this.height ? 0.17 : 0.3;
    // 성탄절에는 해와 달이 양 떼가 걸어가는 쪽의 별빛 하나로 작아진다
    return [
      this.width * lerp(x, 0.9, star),
      this.height - lerp(lerp(y, low, special), this.height * (high + drop), star),
      (74 + first * 66 + full * 106 - star * 67) * this.unit,
      star,
    ];
  }

  /** n번째 양은 정확히 n초에 울타리 위에 있다. 누르면 그 자리에서 폴짝 뛴다. */
  private herd(seconds: number, age: number): void {
    const { width, height, unit, flock } = this;
    const gap = 132 * unit;
    const reach = Math.min(Math.ceil(width / 2 / gap) + 1, MAX_FLOCK / 2 - 1);
    const current = Math.floor(this.walked);
    flock.clear();

    const lamb = this.signs.young;
    const lying = Math.min(1, this.signs.bow + this.signs.rest);
    const calm = 1 - Math.min(1, lying + this.signs.grey);
    for (let i = Math.max(current - reach, this.firstSheep) * 2; i <= (current + reach) * 2; i++) {
      // 반 박자 뒤에는 새끼 양이 따라온다. 네 마리에 한 마리꼴이다
      const n = i / 2;
      const small = i % 2 !== 0;
      if (small && (lamb < 0.01 || Math.floor(n) % 4 || flock.size >= MAX_FLOCK - 1)) continue;
      const size = small ? 0.58 * lamb : 1;
      const since = this.walked - n;
      const x = width / 2 + since * gap;
      const airborne = Math.abs(since) < HOP / 2;
      let jump = airborne ? Math.cos((since / HOP) * Math.PI) * 54 * unit : 0;
      if (small) jump += Math.abs(Math.sin(seconds * 7)) * 7 * unit;
      const hop = seconds - (this.hops.get(n) ?? seconds);
      if (hop > 0 && hop < 0.55) jump += Math.sin((hop / 0.55) * Math.PI) * 38 * unit;
      const stride = jump > 0 ? 1.2 : this.walked * 9 + n;
      // 봄날에는 걸음마다 폴짝거린다
      const joy = this.season[0] * (1 - this.feel[2]) * calm;
      jump += Math.abs(Math.sin((seconds * 2 + n * 0.37) * Math.PI)) * 5 * unit * joy;
      const slope = Math.atan((this.groundAt(x + 4) - this.groundAt(x - 4)) / 8);
      const sheep = {
        x,
        y: this.groundAt(x) + 2 - jump,
        tilt: slope + (airborne ? since * 0.7 : 0),
        scale: unit * size,
        stride,
      };
      if (n === this.firstSheep && this.handoff) {
        // 말에서 태어난 큰 양이 작아지며 무리의 첫 번째 양이 된다
        const t = smooth(LEAVE_AT, FENCE_AT, age);
        const big = Math.min((width * 0.72) / 70, (height * 0.46) / 52);
        sheep.x = lerp(width / 2, x, t);
        sheep.y = lerp(height * 0.48 + 26 * big, sheep.y, t) - Math.sin(t * Math.PI) * 30 * unit;
        sheep.scale = big * (unit / big) ** t;
        sheep.tilt *= t;
        if (t < 1) sheep.stride = 0.6 + t * 9;
      }
      flock.set(n, sheep);
      // 큰 양이 자리를 비울 때까지 다음 양은 기다린다
      if (age < LEAVE_AT + 0.8) break;
    }
    for (const [n, start] of this.hops) if (seconds - start > 0.6) this.hops.delete(n);
  }

  private flockUniforms(): Record<"uFlock" | "uPose" | "uMood", Float32Array> {
    const uFlock = new Float32Array(MAX_FLOCK * 4).fill(1);
    const uPose = new Float32Array(MAX_FLOCK * 4);
    const uMood = new Float32Array(MAX_FLOCK * 4);
    const [cold, heat, sleepy] = this.feel;
    const { bow, rest, grey } = this.signs;
    const lying = Math.min(1, bow + rest);
    for (let i = 0; i < MAX_FLOCK; i++) uFlock[i * 4] = -1e5;
    let i = 0;
    for (const [n, { x, y, tilt, scale, stride }] of this.flock) {
      const blink = smooth(0, 0.09, Math.abs(((this.clock + n * 1.37) % 3.7) - 0.12));
      let look: Point = [0, 0];
      const phase = (n * 0.618) % 1;
      // 저마다 다른 때에 졸다가 깬다. 손이 다가가도 깬다
      const awake = 1 - Math.min(1, bow + grey);
      let doze = sleepy * awake * smooth(-0.55, 0, Math.sin(this.clock * 0.6 + phase * 6.3));
      if (this.notice > 0.01) {
        const dx = this.gaze[0] - x;
        const dy = y - 27 * scale - this.gaze[1];
        const far = Math.max(1, Math.hypot(dx, dy) / (40 * scale));
        doze *= lerp(1, smooth(2, 3.5, far), this.notice);
        const turn = this.notice / (40 * scale) / far;
        look = [dx * turn, dy * turn];
      }
      // 세배는 옆으로 물결처럼 번지고, 현충일에는 모두 고개를 숙이고 있다
      const nod = bow * greet((this.clock + 60 - (n % 40) * 0.22) % 7) + grey * 0.62;
      // 추우면 이따금 몸서리를 친다
      const chill = cold * (0.35 + 0.65 * smooth(0, 0.7, Math.sin(this.clock * 1.4 + phase * 6.3)));
      const shiver = Math.sin(this.clock * 58 + phase * 9) * chill * 1.1 * scale;
      uFlock.set([x + shiver, this.height - y, -tilt, scale], i);
      uPose.set(
        [stride, blink * (1 - 0.92 * doze) * (1 - 0.4 * heat) * (1 - 0.9 * nod), ...look],
        i,
      );
      uMood.set([phase, doze, lying, nod], i);
      i += 4;
    }
    return { uFlock, uPose, uMood };
  }
}
