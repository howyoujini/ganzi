attribute vec4 seed;
attribute float kind;
uniform float uTime;
uniform float uPixel;
uniform vec4 uSeason;
uniform vec3 uFeel; // 추위, 더위, 졸음
uniform float uStar;
uniform vec3 uCrest, uThroat, uNear, uFar, uNose, uBrow, uPoll;
varying float vKind;
varying float vTone;
varying float vAlpha;
varying float vSeed;

const float TAU = 6.2832;

void main() {
  vKind = floor(kind + 0.5);
  vSeed = seed.w;
  vTone = 0.0;
  vAlpha = 1.0;
  vec3 at = vec3(0.0);
  float size = 1.0;

  // 목의 단면: up은 갈기 쪽, side는 카메라 쪽
  vec3 center = (uCrest + uThroat) * 0.5;
  vec3 up = (uCrest - uThroat) * 0.5;
  vec3 side = (uNear - uFar) * 0.5;
  vec3 along = normalize(cross(up, side));
  float flap = uTime * 6.0;

  if (vKind < 0.5) {
    float turn = seed.x * TAU;
    float wide = seed.y * 2.0 - 1.0;
    vec3 out1 = normalize(normalize(up) * cos(turn) * length(side) + normalize(side) * sin(turn) * length(up));
    // 두툼하게 감고, 가장자리로 갈수록 얇다
    at = center + up * cos(turn) + side * sin(turn) + out1 * (0.9 + 1.5 * sqrt(1.0 - wide * wide));
    at += along * (wide * 4.4 + sin(turn * 2.0) * 0.7);
    vTone = turn * length(up) * 0.16;
    // 목 뒤로 돌아간 쪽은 보이지 않는다
    vAlpha = uSeason.w * step(0.02, dot(out1, normalize(cameraPosition - at)));
    size = 1.15;
  } else if (vKind < 1.5) {
    float second = step(0.55, seed.w);
    float far = seed.x * mix(1.0, 0.72, second);
    vec3 start = center + side * 1.25 + normalize(side) * 1.6 - up * 0.25;
    at = start + vec3(2.0 + 3.0 * far, -9.0 * far - 5.0 * second * far, 27.0 * far);
    at.y += sin(far * 5.0 - flap + second * 1.4) * 3.6 * far;
    at.x += cos(far * 4.0 - flap * 0.8) * 2.0 * far;
    at.y += (seed.y - 0.5) * 6.4;
    vTone = far * 4.6;
    // 끝은 술처럼 갈라진다
    float fringe = step(0.93, far / mix(1.0, 0.72, second)) * step(0.5, fract(seed.y * 6.0));
    vAlpha = uSeason.w * (1.0 - fringe);
    size = 1.15;
  } else if (vKind < 2.5) {
    // 입김은 앞으로 나왔다가 바람에 밀려 올라간다
    float puff = floor(seed.x * 3.0);
    float p = fract(uTime * 0.55 + puff / 3.0);
    vec3 spread = (seed.yzw - 0.5) * (2.0 + 9.0 * p);
    at = uNose + vec3(1.5, 1.0 + 9.0 * p, -4.0 - 22.0 * p * (1.0 - p) + 9.0 * p * p) + spread;
    size = 3.0 + 5.0 * p;
    vAlpha = uFeel.x * (1.0 - p) * smoothstep(0.0, 0.12, p) * 0.75;
  } else if (vKind < 3.5) {
    // 땀은 물방울을 따로 그리지 않는다. 말을 이루는 점이 목과 등에서 튀어 뒤로 흩날린다
    float p = fract(uTime * (0.45 + 0.4 * seed.z) + seed.x * 7.0);
    vec3 withers = uCrest + (uCrest - uPoll) * 1.5 - vec3(0.0, 9.0, 0.0);
    vec3 from = seed.y < 0.4 ? mix(uPoll, uCrest, seed.y / 0.4) : mix(uCrest, withers, (seed.y - 0.4) / 0.6);
    from.y -= 1.5 + 5.0 * seed.w * seed.w;
    float kick = 0.35 + 0.65 * fract(seed.w * 13.7);
    at = from + vec3((fract(seed.z * 9.1) - 0.3) * 10.0 * p, (24.0 * p - 27.0 * p * p) * kick, (10.0 + 30.0 * seed.z) * p);
    // 거의 다 고운 점이고, 가끔 굵은 방울이 섞인다
    size = 0.4 + 0.25 * seed.w + 0.45 * step(0.94, fract(seed.z * 5.3));
    vAlpha = smoothstep(0.1, 0.5, uFeel.y) * smoothstep(0.0, 0.08, p) * smoothstep(1.0, 0.55, p);
  } else if (vKind < 5.5) {
    // 갈기를 따라 고르게 놓는다
    vec3 back = uCrest + (uCrest - uPoll) * 0.75 - vec3(0.0, 4.0, 0.0);
    float t = seed.x * 2.0;
    at = t < 1.0 ? mix(uPoll, uCrest, t) : mix(uCrest, back, t - 1.0);
    at += vec3(4.0, 0.8 - seed.y * 4.2, 0.0);
    bool flower = vKind < 4.5;
    size = flower ? 5.8 + seed.z * 2.0 : 5.4 + seed.z * 1.6;
    vAlpha = flower ? uSeason.x : uSeason.z;
    vTone = seed.y;
  } else if (vKind > 6.5) {
    // 앞서가는 별빛 하나. 좁은 화면에서는 머리 위에 뜬다. 첫 점은 빛무리다
    at = projectionMatrix[1][1] > projectionMatrix[0][0] ? uNose + vec3(0.0, 11.0, -31.0) : uPoll + vec3(2.0, 27.0, 1.0);
    at.y += 1.5 * sin(uTime * 1.6);
    vTone = step(0.5, seed.x);
    size = mix(46.0, 9.0, vTone);
    vAlpha = uStar;
  } else {
    float p = fract(uTime * 0.2 + seed.x);
    at = uPoll + vec3(2.0, 5.0 + 17.0 * p, -7.0 - 9.0 * p - 1.5 * sin(p * 9.0));
    size = 5.0 + 5.0 * p;
    vAlpha = uFeel.z * sin(p * 3.1416);
  }

  vec4 view = modelViewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = size * uPixel * projectionMatrix[1][1] * 0.5 / -view.z;
  if (vAlpha < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
