import { signOf } from "../feasts";
import type { Look } from "../look";
import type { ColorId } from "../zodiac";

export type RGB = [number, number, number];

const DAY = {
  sky: "#ffeae0",
  horizon: "#ffbf9c",
  bleed: "#ffb04a",
  far: "#ffc0ae",
  mid: "#fb8f7d",
  front: "#a5121c",
  woolDeep: "#6d0312",
  wool: "#dc1826",
  woolLight: "#ff5a4a",
  woolShine: "#ffe0c4",
  face: "#2c0509",
  eye: "#fffaf2",
  orb: "#ffa51f",
  orbLight: "#ffe27a",
};
export type Palette = Record<keyof typeof DAY, RGB>;

// 낮과 밤을 바로 섞으면 흙빛이 끼어서, 노을과 땅거미를 차례로 거친다
const DUSK: typeof DAY = {
  sky: "#ffc09c",
  horizon: "#ff7d5c",
  bleed: "#ff5f6d",
  far: "#ef7a68",
  mid: "#c73a40",
  front: "#5c0916",
  woolDeep: "#54020f",
  wool: "#d31424",
  woolLight: "#ff5342",
  woolShine: "#ffd9a8",
  face: "#29050a",
  eye: "#fff6ea",
  orb: "#ff6a26",
  orbLight: "#ffc05a",
};

const TWILIGHT: typeof DAY = {
  sky: "#7c2350",
  horizon: "#f0566a",
  bleed: "#e0468a",
  far: "#a02e50",
  mid: "#8c1c38",
  front: "#360612",
  woolDeep: "#500212",
  wool: "#dc1c2c",
  woolLight: "#ff6050",
  woolShine: "#ffe2c0",
  face: "#25040c",
  eye: "#fff6ea",
  orb: "#ffc79a",
  orbLight: "#fff0d8",
};

const NIGHT: typeof DAY = {
  sky: "#1a0410",
  horizon: "#5a1034",
  bleed: "#8a2a7a",
  far: "#43102a",
  mid: "#6a1226",
  front: "#1c0410",
  woolDeep: "#5c0618",
  wool: "#e02634",
  woolLight: "#ff6e5e",
  woolShine: "#ffeedd",
  face: "#ffe8da",
  eye: "#2c0509",
  orb: "#ffdcb4",
  orbLight: "#fffaf0",
};

export const hex = (color: string): RGB => {
  const n = Number.parseInt(color.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;

/** 색상은 도(°), 채도는 배, 밝기는 더하기. 눈에 보이는 밝기가 유지되도록 OKLCH에서 돌린다. */
type Shift = [hue: number, chroma: number, light: number];

function shift([r, g, b]: RGB, [hue, chroma, light]: Shift): RGB {
  const [lr, lg, lb] = [r, g, b].map((v) =>
    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
  );
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s + light;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.hypot(A, B) * chroma;
  const h = Math.atan2(B, A) + (hue * Math.PI) / 180;
  const [x, y] = [c * Math.cos(h), c * Math.sin(h)];
  const l3 = (L + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m3 = (L - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s3 = (L - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ].map((v) => {
    const clamped = Math.min(1, Math.max(0, v));
    return clamped <= 0.0031308 ? clamped * 12.92 : 1.055 * clamped ** (1 / 2.4) - 0.055;
  }) as RGB;
}

interface Theme {
  /** 하늘과 언덕은 붉은 해의 풍경을 돌려서 만든다 */
  sky: Shift;
  hills: Shift;
  /** 그늘, 바탕, 빛, 반짝임 */
  wool: [string, string, string, string];
  woolNight: [string, string, string, string];
  day?: Partial<typeof DAY>;
  night?: Partial<typeof DAY>;
}

const THEMES: Partial<Record<ColorId, Theme>> = {
  blue: {
    sky: [205, 0.9, -0.02],
    hills: [232, 0.95, 0],
    wool: ["#0a1a5e", "#1f50dc", "#5f9dff", "#eaf8ff"],
    woolNight: ["#0d1c66", "#2f66ee", "#83b8ff", "#f0faff"],
  },
  gold: {
    sky: [285, 0.9, -0.03],
    hills: [285, 0.8, 0],
    wool: ["#8a3d00", "#eb960c", "#ffd043", "#fffbe0"],
    woolNight: ["#8a3d06", "#f2a21c", "#ffdc62", "#fffbe6"],
    day: { orb: "#ff6f61", orbLight: "#ffb59a" },
  },
  white: {
    sky: [190, 1.1, -0.13],
    hills: [118, 0.72, -0.04],
    wool: ["#77708c", "#d3cbd6", "#fbf6f0", "#ffffff"],
    woolNight: ["#6c6684", "#cfc8d8", "#fbf7f4", "#ffffff"],
    night: {
      sky: "#060b24",
      horizon: "#173463",
      bleed: "#2f6a94",
      far: "#123a36",
      mid: "#14472f",
      front: "#07180f",
    },
  },
  black: {
    sky: [10, 0.28, -0.03],
    hills: [10, 0.16, 0.1],
    wool: ["#060507", "#1c1920", "#514b59", "#e6e0ec"],
    woolNight: ["#050406", "#211d27", "#6b6476", "#f4eefa"],
    day: { orb: "#ff3b2f", orbLight: "#ff8a66", face: "#100d13" },
    night: {
      sky: "#4a4658",
      horizon: "#8d8296",
      bleed: "#c3b3c4",
      face: "#100d13",
      eye: "#fffaf2",
    },
  },
};

const SKY_KEYS = ["sky", "horizon", "bleed"] as const;
const HILL_KEYS = ["far", "mid", "front"] as const;
const WOOL_KEYS = ["woolDeep", "wool", "woolLight", "woolShine"] as const;

function dye(theme: Theme | undefined): Palette[] {
  return [DAY, DUSK, TWILIGHT, NIGHT].map((stop, i) => {
    const night = i > 2;
    const colors = Object.fromEntries(
      Object.entries({ ...stop, ...(night ? theme?.night : theme?.day) }).map(([key, value]) => [
        key,
        hex(value),
      ]),
    ) as Palette;
    if (!theme) return colors;
    const kept = night ? theme.night : theme.day;
    for (const key of SKY_KEYS) if (!kept?.[key]) colors[key] = shift(colors[key], theme.sky);
    for (const key of HILL_KEYS) if (!kept?.[key]) colors[key] = shift(colors[key], theme.hills);
    WOOL_KEYS.forEach((key, n) => {
      colors[key] = hex((night ? theme.woolNight : theme.wool)[n]);
    });
    return colors;
  });
}

const dyed = new Map<ColorId, Palette[]>();
function stopsOf(color: ColorId): Palette[] {
  let stops = dyed.get(color);
  if (!stops) {
    stops = dye(THEMES[color]);
    dyed.set(color, stops);
  }
  return stops;
}

export function mixPalettes(a: Palette, b: Palette, t: number): Palette {
  return Object.fromEntries(
    Object.entries(a).map(([key, value]) => [key, mix(value, b[key as keyof Palette], t)]),
  ) as Palette;
}

/** 대부분의 프레임은 바로 앞 프레임과 색이 같다 */
let latest = { key: "", palette: {} as Palette };

/** night 0은 낮, 1은 밤이고 그 사이에 노을과 땅거미가 있다. 해와 달은 노을 속에서도 제 색을 지킨다. */
export function paletteAt(color: ColorId, night: number, moon: number): Palette {
  const key = `${color} ${night} ${moon}`;
  if (key === latest.key) return latest.palette;
  const stops = stopsOf(color);
  const at = night * (stops.length - 1);
  const i = Math.min(Math.floor(at), stops.length - 2);
  const [sun, last] = [stops[0], stops[stops.length - 1]];
  const palette = {
    ...mixPalettes(stops[i], stops[i + 1], at - i),
    orb: mix(sun.orb, last.orb, moon),
    orbLight: mix(sun.orbLight, last.orbLight, moon),
  };
  latest = { key, palette };
  return palette;
}

/** 현충일에는 양털도 언덕도 색이 빠진다 */
export function faded(palette: Palette): Palette {
  return Object.fromEntries(
    Object.entries(palette).map(([key, [r, g, b]]) => {
      const grey = r * 0.3 + g * 0.6 + b * 0.1;
      return [key, [grey, grey, grey]];
    }),
  ) as Palette;
}
/** 색이 빠지는 정도 */
export const FADED = 0.88;

/** 띠가 바뀔 때 말의 배경과 양의 하늘이 만나는 빛 */
export function skyOf({ color, night, moon, feast }: Look): RGB {
  const palette = paletteAt(color, night, Number(moon));
  return mix(palette.sky, faded(palette).sky, signOf(feast) === "grey" ? FADED : 0);
}
