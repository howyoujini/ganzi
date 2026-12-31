import {
  type Body,
  CLOCK_AT,
  EACH,
  FENCE,
  FLIGHT,
  HEAD,
  LEAP,
  LEGS,
  OPEN,
  OPENED,
  pop,
  rewound,
  STITCH,
  smooth,
  TUCK,
  TUCKED,
} from "../change";
import { easeSigns, isStill, signsOf } from "../feasts";
import type { Look } from "../look";
import { now } from "../utils/now";
import { type ColorId, colorOf } from "../zodiac";
import { Comb } from "./Comb";
import grainFrag from "./grain.frag";
import { drawTime } from "./numerals";
import { Painter } from "./Painter";
import {
  CREAM,
  FADED,
  faded,
  hex,
  mixPalettes,
  type Palette,
  paletteAt,
  type RGB,
} from "./palette";

type Point = [x: number, y: number];

interface Sheep {
  x: number;
  y: number;
  tilt: number;
  scale: number;
  stride: number;
}

/** 양털 뭉치 여덟 개: 가운데 xy, 반지름. grain.frag의 PUFFS와 같다 */
const PUFFS = [
  [17, 25, 10],
  [9, 33, 11],
  [-3, 36, 12],
  [-15, 31, 11],
  [-20, 21, 9.5],
  [-8, 18, 11],
  [7, 18, 11],
  [-2, 26, 13],
];
/** 말이 입었을 때의 자리. 말의 몸통 한가운데가 원점이고 말과 같은 자로 잰다 */
const WORN = [
  [25, 1, 11],
  [17, 9, 11],
  [2, 9, 11.5],
  [-13, 9, 11],
  [-25, 2, 10.5],
  [-8, -6, 11],
  [12, -6, 11],
  [1, 1, 12],
];

const HOP = 0.8;
const MAX_FLOCK = 16;
/** 계절마다 해가 뜨는 높이 */
const SUN_HEIGHT = [0.41, 0.46, 0.4, 0.31];

/** 7초에 한 번 고개를 땅까지 숙였다가 천천히 든다 */
const greet = (beat: number) => smooth(1, 2.6, beat) * (1 - smooth(4.4, 6, beat));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let waiting: Promise<Painter> | null = null;

/** 셰이더 번역은 오래 걸린다. 앞 장면이 움직이는 동안 시켜 두면 바뀌는 순간 멈추지 않는다. */
export function warmUp(): Promise<Painter> {
  waiting ??= (async () => {
    const painter = new Painter(grainFrag);
    while (!painter.translated) await new Promise(requestAnimationFrame);
    painter.rehearse();
    return painter;
  })();
  return waiting;
}

export class HillScene {
  private digits = document.createElement("canvas");
  private comb = new Comb();
  private combed = false;

  private width = 1;
  private height = 1;
  private unit = 1;

  private time = "";
  /** 시각 대신 해를 위에 쓰고, 언덕을 낮춰 가운데에 목표를 적을 자리를 낸다 */
  private poster = false;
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

  /** 말에서 넘어오기 시작한 때와 말로 넘어가기 시작한 때(초) */
  private came = Number.NEGATIVE_INFINITY;
  private left = Number.POSITIVE_INFINITY;
  /** 말이었거나 말이 될 양. 넘어올 때는 이 양이 맨 앞이다 */
  private hero = Number.NEGATIVE_INFINITY;
  private body?: () => Body | undefined;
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
    readonly painter: Painter,
    private look: Look,
    arriving = false,
    body?: () => Body | undefined,
  ) {
    waiting = null;
    this.color = look.color;
    this.night = look.night;
    this.moon = Number(look.moon);
    this.season = SUN_HEIGHT.map((_, i) => Number(i === look.season));
    this.feel = this.feelGoal(arriving);
    this.signs = signsOf(look.feast);
    this.scarf = hex(colorOf(look.color).scarf);
    const { canvas } = this.painter;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText =
      "position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none;";
    container.prepend(canvas);

    if (arriving) {
      this.body = body;
      if (this.reducedMotion.matches) this.fade([0, 1]);
      else {
        this.came = now().getTime() / 1000;
        this.hero = Math.round(this.came + FENCE);
      }
    }
    this.resize();
    window.addEventListener("resize", this.resize);
    this.listen(canvas);
    this.frameId = requestAnimationFrame(this.frame);
  }

  /** 움직임을 줄인 환경에서는 말의 화면 위에서 서서히 나타나고 사라지기만 한다 */
  private fade(opacity: number[]): void {
    this.painter.canvas.animate({ opacity }, { duration: 600, fill: "both" });
  }

  /** 울타리 앞의 양 한 마리가 커다래졌다가 양털을 벗고 말이 된다 */
  leave(look: Look, body?: () => Body | undefined): void {
    this.setLook(look, this.poster);
    this.painter.canvas.style.pointerEvents = "none";
    if (this.reducedMotion.matches) {
      this.fade([1, 0]);
      return;
    }
    this.body = body;
    this.left = now().getTime() / 1000;
    if (this.left > this.came + FENCE) this.hero = Math.round(this.walked);
  }

  /** 말이 양이 되는 이야기의 어디쯤인지. 다 끝난 뒤에는 끝이 없다 */
  private ageAt(seconds: number): number {
    const age = seconds - this.came;
    return seconds < this.left ? age : Math.min(age, rewound(seconds - this.left));
  }

  private feelGoal(arriving = now().getTime() / 1000 < this.came + CLOCK_AT + 1.3): number[] {
    const { cold, heat, sleepy } = this.look.feel;
    // 말에서 막 태어났거나 말이 되는 양은 눈을 뜨고 있다
    return [cold, heat, arriving || this.left < Number.POSITIVE_INFINITY ? 0 : sleepy];
  }

  private walk(seconds: number, dt: number): void {
    // 말에서 온 양은 쉬는 날에도 울타리를 넘어 언덕 저편까지 걸어간 뒤에 멈춘다
    if (isStill(this.look.feast) && this.ageAt(seconds) > FENCE + 3) {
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

  setLook(look: Look, poster = false): void {
    this.look = look;
    this.poster = poster;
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
      this.came = Number.NEGATIVE_INFINITY;
    } else {
      this.clock += dt;
      this.painter.adapt(real);
      const ease = 1 - Math.exp(-dt * 4);
      // 다 왔으면 멈춰서 색을 다시 섞지 않는다
      const near = (value: number, goal: number) =>
        Math.abs(goal - value) < 0.001 ? goal : value + (goal - value) * ease;
      this.night = near(this.night, look.night);
      this.moon = near(this.moon, Number(look.moon));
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

    this.walk(seconds, dt);
    this.setTime(date);
    this.dyeing = still ? 1 : Math.min(1, this.dyeing + dt / 0.8);
    this.digitMix = still ? 1 : Math.min(1, this.digitMix + dt / 1.1);
    this.draw(date, seconds);
  };

  private setTime(date: Date): void {
    // 포스터 가운데 휴대폰 배경화면만은 휴대폰의 시계가 놓일 자리를 비운다
    const year = this.height > this.width * 2 ? " " : String(this.look.date.getFullYear());
    const time = this.poster ? year : date.toTimeString().slice(0, 5);
    if (time === this.time) return;
    const ctx = this.digits.getContext("2d");
    if (!ctx) return;
    this.digitMix = this.time ? 0 : 1;
    this.time = time;
    this.digitScale = drawTime(ctx, time, this.width, this.height, this.poster);
    this.painter.swap("uDigitsFrom", "uDigitsTo");
    this.painter.setImage("uDigitsTo", this.digits);
  }

  // --- 그리기 ---------------------------------------------------------------

  private get groundBase(): number {
    if (this.poster) return this.height * 0.85;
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
    const { width, height, unit, comb, painter } = this;
    const target = paletteAt(this.color, this.night, this.moon);
    if (this.dyeing === 1) this.oldPalette = null;
    const dyed = this.oldPalette ? mixPalettes(this.oldPalette, target, this.dyeing) : target;
    this.lastPalette = dyed;
    const { taegeuk, lantern, flower, beam, grey } = this.signs;
    const color = grey > 0.001 ? mixPalettes(dyed, faded(dyed), grey * FADED) : dyed;
    const age = this.ageAt(seconds);
    const out = Math.max(0, seconds - this.left);
    this.herd(seconds, age);
    // 크림색 재킷에 말의 색이 배어든다
    const dye = smooth(HEAD, HEAD + 0.8, age);
    const wool = (name: keyof typeof CREAM) =>
      CREAM[name].map((v, i) => lerp(v, color[name][i], dye));

    if (comb.touched || this.combed) {
      painter.setFloats("uComb", comb.columns, comb.rows, comb.data);
      this.combed = comb.touched; // 다 식은 뒤에도 한 번은 빈 격자를 보낸다
    }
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
      uSky: color.sky,
      uHorizon: color.horizon,
      uBleed: color.bleed,
      uFar: color.far,
      uMid: color.mid,
      uFront: color.front,
      uWoolDeep: wool("woolDeep"),
      uWool: wool("wool"),
      uWoolLight: wool("woolLight"),
      uWoolShine: wool("woolShine"),
      uFace: color.face,
      uEye: color.eye,
      uOrb: color.orb,
      uOrbLight: color.orbLight,
      uOrbAt: this.orbAt(date),
      uGlowX: this.glowX,
      uGround: this.groundBase,
      ...this.camera(age),
      ...this.flockUniforms(),
      uInk: smooth(HEAD + 0.4, HEAD + 1, age),
      uBorn: [pop(age - LEGS), pop(age - HEAD)],
      uOpen: age > OPENED ? 1e5 : smooth(OPEN - 0.2, OPENED, age) ** 2 * Math.hypot(width, height),
      uJacket: this.jacket(age),
      uHero: [...this.flock.keys()].indexOf(this.hero),
      uWorn: Number(age < LEAP),
      uDigitScale: this.digitScale,
      uDigitMix: smooth(0, 1, this.digitMix),
      uDigitAmount: smooth(CLOCK_AT - 0.3, CLOCK_AT + 1.2, age) * (1 - smooth(0, 0.6, out)),
    });
  }

  /** 해는 6시에 떠서 18시에 지고, 달은 18시에 떠서 6시에 진다. */
  private orbAt(date: Date): number[] {
    if (this.poster) {
      // 목표 뒤로 지나가지 않게 언제나 언덕 너머에 낮게 걸려 있다
      const size = this.unit * Math.min(1, this.height / 800);
      const y = this.height - this.groundBase + 62 * size;
      return [this.width / 2, y, 120 * size, 0];
    }
    const hour = date.getHours() + date.getMinutes() / 60;
    const progress = ((hour + 6) % 12) / 12;
    const noon = SUN_HEIGHT.reduce((sum, height, i) => sum + height * this.season[i], 0);
    const y = this.height * (0.74 - Math.sin(progress * Math.PI) * lerp(noon, 0.41, this.moon));
    const { sun: first, moon: full, star } = this.signs;
    const special = first + full;
    // 첫 해는 언덕에 반쯤 걸리고, 보름달은 양 떼 뒤에 가득 찬다
    const low = this.groundBase - (first * 74 + full * 150) * this.unit;
    const x = lerp(0.1 + 0.8 * progress, 0.5, special);
    // 세로 화면에서는 두 줄로 쌓인 숫자의 어깨 위에 뜬다
    const high = this.width < this.height ? 0.17 : 0.3;
    // 성탄절에는 해와 달이 양 떼가 걸어가는 쪽의 별빛 하나로 작아진다
    return [
      this.width * lerp(x, 0.9, star),
      this.height - lerp(lerp(y, low, special), this.height * high, star),
      (74 + first * 66 + full * 106 - star * 67) * this.unit,
      star,
    ];
  }

  /** 가운데에 서는 큰 양의 크기 */
  private get big(): number {
    return Math.min((this.width * 0.72) / 70, (this.height * 0.46) / 52);
  }

  private pieces = new Float32Array(PUFFS.length * 4);

  /** 재킷이 될 털 뭉치들. 앞에서 날아와 달리는 말에 붙고, 말이 숨으면 양의 몸으로 부푼다 */
  private jacket(age: number): Float32Array {
    const { width, height } = this;
    const big = this.big;
    const pieces = this.pieces;
    const body = age < TUCKED ? this.body?.() : undefined;
    const puffed = smooth(TUCK + 0.2, TUCKED, age);
    // 벗을 때는 바람에 뒤로 날아간다
    const ahead = this.left === Number.POSITIVE_INFINITY ? 1 : -1;
    PUFFS.forEach(([px, py, pr], i) => {
      let [x, y, r] = [px, py, pr];
      if (body) {
        const start = STITCH + i * EACH;
        const flown = Math.min(1, Math.max(0, (age - start) / FLIGHT)) ** 1.6;
        const k = body.scale / big;
        const [wx, wy, wr] = WORN[i];
        const [cos, sin] = [Math.cos(body.tilt), Math.sin(body.tilt)];
        // 붙는 순간 찌그러졌다가 통통 부푼다
        const land = pop(age - start - FLIGHT);
        const flying = 1 - flown;
        x = (body.x - width / 2) / big + (wx * cos - wy * sin) * k;
        y = (height * 0.48 - body.y) / big + 26 + (wx * sin + wy * cos) * k;
        x += (flying * width * 0.75 * ahead) / big;
        y += ((Math.sin(flown * Math.PI) * 0.16 + flying * ((i % 3) - 1) * 0.2) * height) / big;
        r = wr * k * (0.72 + 0.28 * land);
      }
      pieces[i * 4] = lerp(x, px, puffed);
      pieces[i * 4 + 1] = lerp(y, py, puffed);
      pieces[i * 4 + 2] = lerp(r, pr, puffed);
    });
    return pieces;
  }

  /** 변신하는 동안에는 양을 가까이서 따라 걷다가, 울타리를 넘을 때까지 천천히 물러난다 */
  private camera(age: number): { uCam: number[]; uZoom: number } {
    const { height } = this;
    const big = this.big;
    const back = smooth(LEAP, FENCE - 0.1, age);
    if (back === 1) return { uCam: [0, 0, 0, 0], uZoom: 1 };
    const x = this.placeOf(this.hero);
    const y = height - this.groundAt(x) - 2;
    return {
      uCam: [x, y, lerp(this.width / 2, x, back), lerp(height * 0.52 - 26 * big, y, back)],
      uZoom: (big / this.unit) ** (1 - back),
    };
  }

  /** n번째 양이 지금 걷고 있는 가로 자리 */
  private placeOf(n: number): number {
    return this.width / 2 + (this.walked - n) * 132 * this.unit;
  }

  /** n번째 양은 정확히 n초에 울타리 위에 있다. 누르면 그 자리에서 폴짝 뛴다. */
  private herd(seconds: number, age: number): void {
    const { width, unit, flock } = this;
    const gap = 132 * unit;
    const reach = Math.min(Math.ceil(width / 2 / gap) + 1, MAX_FLOCK / 2 - 1);
    const current = Math.floor(this.walked);
    flock.clear();

    const lamb = this.signs.young;
    const lying = Math.min(1, this.signs.bow + this.signs.rest);
    const calm = 1 - Math.min(1, lying + this.signs.grey);
    const coming = age < FENCE && seconds < this.left;
    // 말에서 태어난 양은 좁은 화면에서도 울타리에 오기 전부터 가운데에 있다
    const last = Math.max(current + reach, coming ? this.hero : current);
    const first = seconds < this.left ? this.hero : Number.NEGATIVE_INFINITY;
    for (let i = Math.max(current - reach, first) * 2; i <= last * 2; i++) {
      // 반 박자 뒤에는 새끼 양이 따라온다. 네 마리에 한 마리꼴이다
      const n = i / 2;
      const small = i % 2 !== 0;
      if (small && (lamb < 0.01 || Math.floor(n) % 4 || flock.size >= MAX_FLOCK - 1)) continue;
      const size = small ? 0.58 * lamb : 1;
      const since = this.walked - n;
      const x = this.placeOf(n);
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
      if (n === this.hero && age < FENCE) {
        // 털 속에서 갈아입느라 들썩거리다가, 땅이 보이면 걷기 시작한다
        const busy = smooth(TUCK + 0.3, TUCKED, age) * (1 - smooth(HEAD, HEAD + 0.5, age));
        const free = smooth(HEAD, OPENED, age);
        sheep.y += jump * (1 - free);
        sheep.tilt = sheep.tilt * free + Math.sin(age * 30) * 0.07 * busy;
      }
      flock.set(n, sheep);
    }
    for (const [n, start] of this.hops) if (seconds - start > 0.6) this.hops.delete(n);
  }

  private uniforms = {
    uFlock: new Float32Array(MAX_FLOCK * 4),
    uPose: new Float32Array(MAX_FLOCK * 4),
    uMood: new Float32Array(MAX_FLOCK * 4),
  };

  private flockUniforms(): Record<"uFlock" | "uPose" | "uMood", Float32Array> {
    const { uFlock, uPose, uMood } = this.uniforms;
    const [cold, heat, sleepy] = this.feel;
    const { bow, rest, grey } = this.signs;
    const lying = Math.min(1, bow + rest);
    uFlock.fill(1);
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
    return this.uniforms;
  }
}
