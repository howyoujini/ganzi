/**
 * 띠가 바뀌는 시간표(초). 앞 동물이 먼지로 흩어지며 배경이 하늘빛이 되고,
 * 두 화면이 같은 하늘빛일 때 겹쳐 넘기면, 다음 동물이 먼지에서 뭉친다.
 */
export const BLOW = 1.2;
export const MEET = 0.9;
export const FADE = 0.6;
export const GATHER = 1.7;
export const CHANGE_MS = (MEET + FADE) * 1000;

export const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
