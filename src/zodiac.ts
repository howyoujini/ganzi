/** 지지 순서대로의 열두 띠. 장면이 준비된 띠만 ready다. */
export const ANIMALS = [
  {
    id: "rat",
    name: "쥐",
    en: "Rat",
    branch: "자",
    ready: false,
    hanja: "子",
    meaning: "재물과 부지런함",
    year: "부지런히 모으는",
  },
  {
    id: "ox",
    name: "소",
    en: "Ox",
    branch: "축",
    ready: false,
    hanja: "丑",
    meaning: "끈기와 믿음",
    year: "묵묵히 일구는",
  },
  {
    id: "tiger",
    name: "호랑이",
    en: "Tiger",
    branch: "인",
    ready: false,
    hanja: "寅",
    meaning: "용기와 힘",
    year: "용감하게 나서는",
  },
  {
    id: "rabbit",
    name: "토끼",
    en: "Rabbit",
    branch: "묘",
    ready: false,
    hanja: "卯",
    meaning: "슬기와 평화",
    year: "가볍게 뛰어오르는",
  },
  {
    id: "dragon",
    name: "용",
    en: "Dragon",
    branch: "진",
    ready: false,
    hanja: "辰",
    meaning: "큰 꿈과 변화",
    year: "높이 날아오르는",
  },
  {
    id: "snake",
    name: "뱀",
    en: "Snake",
    branch: "사",
    ready: false,
    hanja: "巳",
    meaning: "지혜와 새 시작",
    year: "지혜롭게 허물을 벗는",
  },
  {
    id: "horse",
    name: "말",
    en: "Horse",
    branch: "오",
    ready: true,
    hanja: "午",
    meaning: "자유와 열정",
    year: "힘차게 달리는",
  },
  {
    id: "sheep",
    name: "양",
    en: "Sheep",
    branch: "미",
    ready: true,
    hanja: "未",
    meaning: "온순함과 화합",
    year: "함께 평화롭게 걷는",
  },
  {
    id: "monkey",
    name: "원숭이",
    en: "Monkey",
    branch: "신",
    ready: false,
    hanja: "申",
    meaning: "재치와 솜씨",
    year: "재치 있게 풀어 가는",
  },
  {
    id: "rooster",
    name: "닭",
    en: "Rooster",
    branch: "유",
    ready: false,
    hanja: "酉",
    meaning: "새벽과 시작",
    year: "새벽을 여는",
  },
  {
    id: "dog",
    name: "개",
    en: "Dog",
    branch: "술",
    ready: false,
    hanja: "戌",
    meaning: "의리와 보살핌",
    year: "곁을 지키는",
  },
  {
    id: "pig",
    name: "돼지",
    en: "Pig",
    branch: "해",
    ready: false,
    hanja: "亥",
    meaning: "복과 넉넉함",
    year: "복을 불러오는",
  },
] as const;

/** 천간 순서대로의 다섯 색. 색 하나가 천간 두 개를 맡는다. thread는 천 위에서도 읽히는 색, scarf는 털색과 어울리는 목도리. */
export const COLORS = [
  {
    id: "blue",
    name: "푸른",
    en: "Blue",
    swatch: "#2458d6",
    thread: "#2458d6",
    scarf: "#f2a62b",
    element: "나무",
    meaning: "새로 돋는 시작",
  },
  {
    id: "red",
    name: "붉은",
    en: "Red",
    swatch: "#d0142a",
    thread: "#d0142a",
    scarf: "#f4b23c",
    element: "불",
    meaning: "타오르는 열정",
  },
  {
    id: "gold",
    name: "황금",
    en: "Golden",
    swatch: "#f0a51a",
    thread: "#a85a00",
    scarf: "#d23a3f",
    element: "흙",
    meaning: "모두를 품는 중심",
  },
  {
    id: "white",
    name: "흰",
    en: "White",
    swatch: "#f3ece2",
    thread: "#77708c",
    scarf: "#d63a45",
    element: "쇠",
    meaning: "단단한 마음과 결실",
  },
  {
    id: "black",
    name: "검은",
    en: "Black",
    swatch: "#1d1a20",
    thread: "#1d1a20",
    scarf: "#e0413a",
    element: "물",
    meaning: "깊은 지혜와 흐름",
  },
] as const;

export type AnimalId = (typeof ANIMALS)[number]["id"];
export type ColorId = (typeof COLORS)[number]["id"];

/** 천간 열 개: 음, 한자, 떠올리는 모습, 그해를 여는 말 */
const STEMS = [
  ["갑", "甲", "큰 나무", "큰 나무처럼 곧게"],
  ["을", "乙", "풀꽃", "풀꽃처럼 부드럽게"],
  ["병", "丙", "태양", "태양처럼 환하게"],
  ["정", "丁", "등불", "등불처럼 따뜻하게"],
  ["무", "戊", "큰 산", "큰 산처럼 듬직하게"],
  ["기", "己", "들판", "들판처럼 넉넉하게"],
  ["경", "庚", "바위", "바위처럼 단단하게"],
  ["신", "辛", "보석", "보석처럼 맑게"],
  ["임", "壬", "바다", "바다처럼 깊게"],
  ["계", "癸", "봄비", "봄비처럼 촉촉하게"],
] as const;
const cycle = (year: number, length: number) => (((year - 4) % length) + length) % length;

/** 연도 하나로 띠와 색이 함께 정해진다. 해는 1월 1일에 바뀐다. */
export function zodiacOf(year: number) {
  const index = cycle(year, 10);
  const [sound, hanja, image, manner] = STEMS[index];
  const animal = ANIMALS[cycle(year, 12)];
  return {
    animal,
    color: COLORS[Math.floor(index / 2)],
    era: `${sound}${animal.branch}년`,
    stem: { sound, hanja, image },
    meaning: `${manner}, ${animal.year} 해`,
  };
}

export const animalOf = (id: AnimalId) => ANIMALS.find((a) => a.id === id) ?? ANIMALS[7];
export const colorOf = (id: ColorId) => COLORS.find((c) => c.id === id) ?? COLORS[1];
