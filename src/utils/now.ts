// `?at=2026-12-31T23:59:50`을 붙이면 그 시각부터 시계가 흐른다. 자정 전환을 미리 볼 때 쓴다.
const at = new Date(new URLSearchParams(window.location.search).get("at") ?? Number.NaN).getTime();
const offset = Number.isNaN(at) ? 0 : at - Date.now();

export const now = (): Date => new Date(Date.now() + offset);
