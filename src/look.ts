import { type Feast, feastOn } from "./feasts";
import { ANIMALS, type AnimalId, COLORS, type ColorId, zodiacOf } from "./zodiac";

export const SEASONS = ["봄", "여름", "가을", "겨울"] as const;

/**
 * 사용자가 고정한 값. 비어 있는 자리는 지금을 따라 흐른다.
 * 날짜는 띠와 색의 기본값을 정하지만, 띠나 색을 골라도 날짜는 바뀌지 않는다.
 */
export interface Pins {
  date?: Date;
  animal?: AnimalId;
  color?: ColorId;
  theme?: "light" | "dark";
  /** 버튼을 숨기고 그림과 시계만 본다 */
  view?: "poster";
}

/** 지금과 고정한 값으로 정해진 그림의 재료. 축마다 그림에서 맡는 것이 다르다. */
export interface Look {
  /** 그림이 가리키는 날. 시각은 쓰지 않는다 */
  date: Date;
  /** 12간지: 형태 */
  animal: AnimalId;
  /** 오행: 색조 */
  color: ColorId;
  /** 음양: 밝기. 0은 낮, 1은 밤이고 새벽과 해 질 녘에는 그 사이를 지난다 */
  night: number;
  dark: boolean;
  /** 하늘에 뜬 것이 달인지 */
  moon: boolean;
  /** 월, 춘하추동: 공기. SEASONS의 순서 */
  season: number;
  /** 그날이 공휴일이면 무슨 날인지 */
  feast?: Feast;
  /** 계절과 시간에 몸이 느끼는 추위, 더위, 졸음. 0이면 아무렇지 않다 */
  feel: Record<"cold" | "heat" | "sleepy", number>;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function lookAt(pins: Pins, now: Date): Look {
  const date = pins.date ?? now;
  const feast = feastOn(date);
  const { animal, color } = zodiacOf(date.getFullYear());
  const hour = now.getHours() + now.getMinutes() / 60;
  const night = pins.theme ? Number(pins.theme === "dark") : clamp((Math.abs(hour - 12.5) - 5) / 2);
  const season = Math.floor(((date.getMonth() + 10) % 12) / 3);
  /** 하루를 원으로 보고 그 시각에서 몇 시간 떨어졌는지 */
  const from = (at: number) => 12 - Math.abs(12 - Math.abs(hour - at));
  // 가장 더운 때는 오후 2시, 가장 졸린 때는 새벽 2시다. 밝기를 고정하면 그림의 낮밤을 따른다
  const noon = pins.theme ? 1 - night : clamp((6.5 - from(14)) / 3);
  const sleepy = pins.theme ? night : clamp((5 - from(2)) / 1.5);
  return {
    date,
    // ponytail: 장면이 없는 해가 오면 양으로 버틴다. 새 띠가 준비되면 저절로 바뀐다
    animal: pins.animal ?? (animal.ready ? animal.id : "sheep"),
    color: pins.color ?? color.id,
    night,
    dark: night > 0.5,
    // 추석에는 낮에도 보름달이, 신정에는 밤에도 첫 해가 떠 있다
    moon:
      feast?.id === "chuseok" ||
      (feast?.id !== "newyear" && (pins.theme ? pins.theme === "dark" : hour < 6 || hour >= 18)),
    season,
    feast,
    feel: {
      cold: season === 3 ? 0.5 + 0.5 * night : 0,
      heat: season === 1 ? noon : 0,
      sleepy,
    },
  };
}

export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * 지금과 같은 값은 고정하지 않는다. 그래야 내일도 지금을 그린다.
 * 날짜를 고정했다면 직접 고른 띠와 색도 남긴다. 그래야 오늘로 돌아와도 그대로다.
 */
export function tidy({ date, animal, color, theme, view }: Pins, now: Date): Pins {
  const pins: Pins = {};
  if (date && !isSameDay(date, now)) pins.date = date;
  const year = zodiacOf(now.getFullYear());
  if (animal && (pins.date || animal !== year.animal.id)) pins.animal = animal;
  if (color && (pins.date || color !== year.color.id)) pins.color = color;
  if (theme) pins.theme = theme;
  if (view) pins.view = view;
  return pins;
}

const pad = (n: number, length = 2) => String(n).padStart(length, "0");

function parseDate(text: string | null): Date | undefined {
  const match = text?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  // 2월 30일처럼 없는 날과 아직 그림이 없는 띠의 해는 받지 않는다
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return undefined;
  return zodiacOf(year).animal.ready ? date : undefined;
}

export function readPins(search: string, now: Date): Pins {
  const query = new URLSearchParams(search);
  const theme = query.get("theme");
  return tidy(
    {
      date: parseDate(query.get("date")),
      animal: ANIMALS.find(({ id, ready }) => ready && id === query.get("animal"))?.id,
      color: COLORS.find(({ id }) => id === query.get("color"))?.id,
      theme: theme === "light" || theme === "dark" ? theme : undefined,
      view: query.get("view") === "poster" ? "poster" : undefined,
    },
    now,
  );
}

/** 고정한 값만 주소에 남긴다. 다른 항목은 건드리지 않는다. */
export function writePins(search: string, { date, animal, color, theme, view }: Pins): string {
  const query = new URLSearchParams(search);
  const values = {
    date:
      date && `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    animal,
    color,
    theme,
    view,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
  // `at`의 시각에 든 쌍점은 읽기 쉽게 그대로 둔다
  return query.toString().replace(/%3A/g, ":");
}
