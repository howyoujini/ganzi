/** 지지 순서대로의 열두 띠. 장면이 준비된 띠만 ready다. */
export const ANIMALS = [
  { id: "rat", name: "쥐", en: "Rat", branch: "자", ready: false },
  { id: "ox", name: "소", en: "Ox", branch: "축", ready: false },
  { id: "tiger", name: "호랑이", en: "Tiger", branch: "인", ready: false },
  { id: "rabbit", name: "토끼", en: "Rabbit", branch: "묘", ready: false },
  { id: "dragon", name: "용", en: "Dragon", branch: "진", ready: false },
  { id: "snake", name: "뱀", en: "Snake", branch: "사", ready: false },
  { id: "horse", name: "말", en: "Horse", branch: "오", ready: true },
  { id: "sheep", name: "양", en: "Sheep", branch: "미", ready: true },
  { id: "monkey", name: "원숭이", en: "Monkey", branch: "신", ready: false },
  { id: "rooster", name: "닭", en: "Rooster", branch: "유", ready: false },
  { id: "dog", name: "개", en: "Dog", branch: "술", ready: false },
  { id: "pig", name: "돼지", en: "Pig", branch: "해", ready: false },
] as const;

/** 천간 순서대로의 다섯 색. 색 하나가 천간 두 개를 맡는다. thread는 천 위에서도 읽히는 색, scarf는 털색과 어울리는 목도리. */
export const COLORS = [
  { id: "blue", name: "푸른", en: "Blue", swatch: "#2458d6", thread: "#2458d6", scarf: "#f2a62b" },
  { id: "red", name: "붉은", en: "Red", swatch: "#d0142a", thread: "#d0142a", scarf: "#f4b23c" },
  {
    id: "gold",
    name: "황금",
    en: "Golden",
    swatch: "#f0a51a",
    thread: "#a85a00",
    scarf: "#d23a3f",
  },
  { id: "white", name: "흰", en: "White", swatch: "#f3ece2", thread: "#77708c", scarf: "#d63a45" },
  {
    id: "black",
    name: "검은",
    en: "Black",
    swatch: "#1d1a20",
    thread: "#1d1a20",
    scarf: "#e0413a",
  },
] as const;

export type AnimalId = (typeof ANIMALS)[number]["id"];
export type ColorId = (typeof COLORS)[number]["id"];

const STEMS = "갑을병정무기경신임계";
const cycle = (year: number, length: number) => (((year - 4) % length) + length) % length;

/** 연도 하나로 띠와 색이 함께 정해진다. 해는 1월 1일에 바뀐다. */
export function zodiacOf(year: number) {
  const stem = cycle(year, 10);
  const animal = ANIMALS[cycle(year, 12)];
  return { animal, color: COLORS[Math.floor(stem / 2)], era: `${STEMS[stem]}${animal.branch}년` };
}

export const animalOf = (id: AnimalId) => ANIMALS.find((a) => a.id === id) ?? ANIMALS[7];
export const colorOf = (id: ColorId) => COLORS.find((c) => c.id === id) ?? COLORS[1];
