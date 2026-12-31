/**
 * 말이 양이 되는 이야기의 시간표(초). 말이 양털 재킷을 입고, 그 안으로 쏙 들어갔다가 양이 되어 나온다.
 * 양이 말이 될 때는 같은 이야기를 거꾸로, 조금 빠르게 감는다.
 */
/** 양털 뭉치가 하나씩 날아와 붙는다 */
export const STITCH = 0.15;
export const EACH = 0.11;
export const FLIGHT = 0.5;
/** 말이 재킷 속으로 다리와 머리를 집어넣는다 */
export const TUCK = 2;
export const TUCKED = 2.7;
/** 양의 다리와 얼굴이 튀어나온다 */
export const LEGS = 2.7;
export const HEAD = 2.9;
/** 양을 가운데 두고 양의 세상이 동그랗게 열린다 */
export const OPEN = 2.95;
export const OPENED = 3.6;
/** 가까이서 언덕을 걷는 양을 따라가던 카메라가 물러나고, 다 물러나면 양이 울타리를 넘는다 */
export const LEAP = 4.4;
export const FENCE = 6.2;
export const CLOCK_AT = 6.4;

const REWIND = 1.7;
/** 거꾸로 감기 시작해서 seconds초가 지났을 때 이야기의 어디쯤인지 */
export const rewound = (seconds: number): number => FENCE - seconds * REWIND;
/** 앞 동물을 치워도 되는 때. 어느 쪽으로 바뀌든 같다 */
export const CHANGE_MS = (FENCE / REWIND) * 1000;

/** 달리는 말의 몸통이 화면에서 있는 자리와, 말의 크기 1이 차지하는 픽셀, 기울기 */
export interface Body {
  x: number;
  y: number;
  scale: number;
  tilt: number;
}

export const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** 0에서 1로 튀어나와 조금 지나쳤다가 돌아온다 */
export const pop = (seconds: number): number => {
  if (seconds <= 0) return 0;
  return seconds > 1.5 ? 1 : 1 - Math.exp(-7 * seconds) * Math.cos(12 * seconds);
};
