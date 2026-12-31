/** 한국 공휴일 */
export const FEASTS = {
  newyear: "신정",
  seollal: "설날",
  samil: "삼일절",
  labor: "노동절",
  children: "어린이날",
  buddha: "부처님오신날",
  memorial: "현충일",
  constitution: "제헌절",
  liberation: "광복절",
  chuseok: "추석",
  foundation: "개천절",
  hangul: "한글날",
  christmas: "성탄절",
} as const;

export type FeastId = keyof typeof FEASTS;
export interface Feast {
  id: FeastId;
  /** 연휴와 대체공휴일까지 적은 이름 */
  name: string;
}

const SOLAR: [month: number, day: number, id: FeastId][] = [
  [1, 1, "newyear"],
  [3, 1, "samil"],
  [5, 1, "labor"],
  [5, 5, "children"],
  [6, 6, "memorial"],
  [7, 17, "constitution"],
  [8, 15, "liberation"],
  [10, 3, "foundation"],
  [10, 9, "hangul"],
  [12, 25, "christmas"],
];
const LUNAR: Record<string, FeastId> = { "1/1": "seollal", "4/8": "buddha", "8/15": "chuseok" };

const dangi = new Intl.DateTimeFormat("en-u-ca-dangi", { month: "numeric", day: "numeric" });
const hasLunar = dangi.resolvedOptions().calendar === "dangi";
const lunarOf = (date: Date) => {
  const parts = dangi.formatToParts(date);
  const read = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${read("month")}/${read("day")}`;
};

/**
 * 2026년부터 시행된 규칙. 신정과 현충일은 대체하지 않고, 설과 추석 연휴는 일요일과 겹칠 때만 대체한다.
 * ponytail: 선거일과 임시공휴일은 해마다 따로 정해져서 넣지 않았다. 필요하면 여기에 날짜를 더한다
 */
function feastsOf(year: number): Map<string, Feast> {
  const found: { date: Date; id: FeastId; name: string }[] = SOLAR.map(([month, day, id]) => ({
    date: new Date(year, month - 1, day),
    id,
    name: FEASTS[id],
  }));
  for (let day = 1; hasLunar && day <= 366; day++) {
    const date = new Date(year, 0, day);
    const id = date.getFullYear() === year ? LUNAR[lunarOf(date)] : undefined;
    if (!id) continue;
    const name = FEASTS[id];
    found.push({ date, id, name });
    if (id === "buddha") continue;
    for (const step of [-1, 1]) {
      found.push({ date: new Date(year, 0, day + step), id, name: `${name} 연휴` });
    }
  }
  found.sort((a, b) => a.date.getTime() - b.date.getTime());

  const days = new Map<string, Feast>();
  const crowded: typeof found = [];
  for (const feast of found) {
    const { date, id, name } = feast;
    const key = date.toDateString();
    const long = id === "seollal" || id === "chuseok";
    const weekend = date.getDay() === 0 || (date.getDay() === 6 && !long);
    if (days.has(key) || weekend) crowded.push(feast);
    if (!days.has(key)) days.set(key, { id, name });
  }
  for (const { date, id } of crowded) {
    if (id === "newyear" || id === "memorial") continue;
    const next = new Date(date);
    do next.setDate(next.getDate() + 1);
    while (next.getDay() % 6 === 0 || days.has(next.toDateString()));
    days.set(next.toDateString(), { id, name: `${FEASTS[id]} 대체공휴일` });
  }
  return days;
}

const years = new Map<number, Map<string, Feast>>();

/** 그날이 공휴일이면 무슨 날인지 */
export function feastOn(date: Date): Feast | undefined {
  const year = date.getFullYear();
  let days = years.get(year);
  if (!days) {
    days = feastsOf(year);
    years.set(year, days);
  }
  return days.get(date.toDateString());
}

/** 공휴일마다 장면에서 딱 하나만 달라진다. 물건을 달지 않고 몸의 색과 빛, 자세만 바꾼다 */
const SIGN_OF = {
  newyear: "sun", // 첫 해
  seollal: "bow", // 엎드려 세배한다
  samil: "taegeuk", // 위는 붉고 아래는 푸르다
  labor: "rest", // 앉아서 쉰다
  children: "young", // 망아지와 새끼 양
  buddha: "lantern", // 몸속에 등불이 켜진다
  memorial: "grey", // 색이 옅어진다
  constitution: "flower", // 무궁화처럼 붉은 속에서 분홍으로 번진다
  liberation: "taegeuk",
  chuseok: "moon", // 보름달
  foundation: "beam", // 하늘에서 내려온 빛 한 줄기
  hangul: "words", // 한글로 쓴 시각
  christmas: "star", // 앞을 비추는 별빛
} as const satisfies Record<FeastId, string>;
export type Sign = (typeof SIGN_OF)[FeastId];
/** 그 그림이 나타난 정도 */
export type Signs = Record<Sign, number>;

export const signOf = (feast?: Feast): Sign | undefined => feast && SIGN_OF[feast.id];
export function signsOf(feast?: Feast): Signs {
  const now = signOf(feast);
  return Object.fromEntries(
    Object.values(SIGN_OF).map((sign) => [sign, Number(sign === now)]),
  ) as Signs;
}
export function easeSigns(signs: Signs, feast: Feast | undefined, ease: number): void {
  const now = signOf(feast);
  for (const sign of Object.keys(signs) as Sign[]) {
    signs[sign] += (Number(sign === now) - signs[sign]) * ease;
  }
}

/** 양 떼가 걷지 않는 날: 세배하거나, 쉬거나, 고개를 숙인다 */
export const isStill = (feast?: Feast) => ["bow", "rest", "grey"].includes(signOf(feast) as string);
