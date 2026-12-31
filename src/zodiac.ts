/** 지지 순서대로의 열두 띠. 저마다 하루의 두 시간을 맡고, 쥐가 자정이다. 장면이 준비된 띠만 ready다. */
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
    story:
      "신들의 경주에서 소 등에 몰래 탔다가 결승선 앞에서 폴짝, 1등이 됐대요. 작다고 얕보면 안 돼요",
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
    story:
      "걸음이 느린 걸 알아서 누구보다 먼저 길을 나섰대요. 쥐만 아니었으면 1등이었을 텐데, 화도 안 내요",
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
    story:
      "옛사람들은 문에 호랑이를 그려 붙여 나쁜 기운을 쫓았어요. 까치랑 같이 있으면 조금 허술해 보여요",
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
    story: "달에서 떡방아를 찧느라 밤을 새우고 새벽에 퇴근해요. 귀가 커서 남의 말도 잘 들어 줘요",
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
    story: "열둘 가운데 혼자만 상상 속 동물이에요. 비를 뿌려 주고 오느라 경주에서는 5등을 했대요",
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
    story: "허물을 벗을 때마다 새로 시작해요. 다리가 없어도 6등이니, 조건 탓은 하지 않기로 해요",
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
    story: "해가 가장 높은 한낮의 동물이에요. 가만히 있는 게 제일 어려워서 일단 달리고 생각해요",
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
    story:
      "무릎을 꿇고 젖을 먹어서 예부터 효심의 상징이었어요. 혼자 빨리 가기보다 같이 천천히 가요",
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
    story: "꾀도 많고 손재주도 많아요. 나무에서 떨어져도 원래 내려오려던 척할 수 있어요",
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
    story: "열둘 가운데 하나뿐인 새예요. 새벽을 깨우는 게 일이라 해가 지면 칼같이 퇴근해요",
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
    story: "모두 집에 돌아온 저녁, 문 앞을 지키는 시간이에요. 한번 내 편이면 끝까지 내 편이에요",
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
    story: "경주에서는 밥 먹고 한숨 자다가 꼴찌를 했대요. 그래도 꿈에 나오면 다들 복권을 사러 가요",
  },
] as const;

/** 천간 순서대로의 다섯 색(오방색). where는 맡은 방향과 계절. 색 하나가 천간 두 개를 맡는다. thread는 천 위에서도 읽히는 색, scarf는 털색과 어울리는 목도리. */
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
    where: "동쪽, 봄",
    story: "새싹이 돋는 색이라 뭐든 시작하고 싶어져요. 우리말로는 풀도 하늘도 다 푸르러요",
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
    where: "남쪽, 여름",
    story: "나쁜 기운이 무서워하는 색이래요. 동짓날 팥죽이 붉은 것도 그래서예요",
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
    where: "가운데, 환절기",
    story: "동서남북의 한가운데라 황제의 옷에 쓰던 색이에요. 계절 사이를 부드럽게 이어 줘요",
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
    where: "서쪽, 가을",
    story: "곡식이 여무는 가을의 색이에요. 꾸미지 않아도 당당해서 옛사람들이 즐겨 입었어요",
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
    where: "북쪽, 겨울",
    story: "깊은 물의 색이에요. 조용해 보여도 겨울 동안 봄을 준비하고 있어요",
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
/** 띠가 맡은 두 시간. 자시는 23–1시다 */
export function hoursOf(id: AnimalId): string {
  const start = (ANIMALS.findIndex((a) => a.id === id) * 2 + 23) % 24;
  return `${animalOf(id).branch}시, ${start}–${(start + 2) % 24}시`;
}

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

/** 이 띠와 색이 함께 오는, from부터 가장 가까운 해. 60년에 한 번뿐이다 */
export function nextYear(animal: AnimalId, color: ColorId, from: number): number {
  let year = from;
  while (zodiacOf(year).animal.id !== animal || zodiacOf(year).color.id !== color) year++;
  return year;
}

export const animalOf = (id: AnimalId) => ANIMALS.find((a) => a.id === id) ?? ANIMALS[7];
export const colorOf = (id: ColorId) => COLORS.find((c) => c.id === id) ?? COLORS[1];
