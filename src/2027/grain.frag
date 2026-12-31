#version 300 es
precision highp float;

// 2027의 모든 것을 알갱이로 그린다. 속은 부드러운 그라데이션, 가장자리는 흩어지는 점.
in vec2 vUv;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uUnit;
uniform float uNight;
uniform vec4 uSeason;     // 봄, 여름, 가을, 겨울이 섞인 정도

uniform vec3 uSky, uHorizon, uBleed, uFar, uMid, uFront;
uniform vec3 uWoolDeep, uWool, uWoolLight, uWoolShine, uFace, uEye, uOrb, uOrbLight;

uniform vec4 uOrbAt;      // xy 위치, z 반지름, w 별빛이 된 정도
uniform float uGlowX;     // 커서를 따라오는 빛의 가로 위치
uniform float uGround;    // 앞 언덕의 기준 높이(위에서부터)
uniform vec4 uCam;        // 카메라: xy 자리가 화면의 zw에 놓인다
uniform float uZoom;      // 카메라가 다가간 배율
uniform vec4 uFlock[16];  // 발밑 xy, 기울기, 크기
uniform vec4 uPose[16];   // 걸음, 눈 뜬 정도, 시선 xy
uniform vec4 uMood[16];   // 저마다 다른 박자, 조는 정도, 엎드린 정도, 고개 숙인 정도
uniform vec3 uFeel;       // 추위, 더위, 졸음
uniform vec3 uScarf;
uniform vec3 uDye;        // 공휴일의 털빛: 태극, 등불, 무궁화
uniform float uBeam;      // 하늘에서 내려온 빛줄기
uniform float uPlain;     // 공휴일에는 0이 되어 입고 꽂은 것을 걷는다
uniform float uInk;       // 입고 꽂은 것이 나타난 정도
uniform vec2 uBorn;       // 다리와 얼굴이 튀어나온 정도
uniform float uOpen;      // 양의 세상이 열린 반지름. 그 바깥은 비어 말의 화면이 비친다
uniform vec4 uJacket[8];  // 말이 입은 양털 뭉치: 중심 xy, 반지름
uniform float uHero;      // 말이었거나 말이 될 양의 번호. 없으면 -1
uniform float uWorn;      // 그 양이 PUFFS 대신 uJacket을 입고 있는지

uniform float uDigitScale;
uniform float uDigitMix;
uniform float uDigitAmount;

uniform sampler2D uDigitsFrom, uDigitsTo, uComb;

// 양털 뭉치: 중심 xy, 반지름. 발밑이 원점이고 위가 +
const vec3 PUFFS[8] = vec3[8](
  vec3(17.0, 25.0, 10.0), vec3(9.0, 33.0, 11.0), vec3(-3.0, 36.0, 12.0), vec3(-15.0, 31.0, 11.0),
  vec3(-20.0, 21.0, 9.5), vec3(-8.0, 18.0, 11.0), vec3(7.0, 18.0, 11.0), vec3(-2.0, 26.0, 13.0));
const vec4 LEGS = vec4(-15.0, -8.0, 6.0, 13.0);
const vec4 LEG_PHASE = vec4(4.7, 1.6, 3.1, 0.0);

float hash(vec2 cell) {
  uvec2 q = uvec2(ivec2(cell) + 32768) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n = (n ^ (n >> 15)) * 2798796415u;
  return float(n ^ (n >> 14)) / 4294967295.0;
}

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float capsule(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

float oval(vec2 p, vec2 r) {
  return (length(p / r) - 1.0) * min(r.x, r.y);
}

/** 뭉게뭉게한 낮은 주파수 굴곡 */
float lumps(vec2 q) {
  return 0.5 * sin(q.x + 1.6 * sin(q.y * 0.7 + uTime * 0.35)) +
         0.5 * sin(q.y * 1.2 + 1.4 * sin(q.x * 0.9 - uTime * 0.3));
}

/** 밤에는 지평선 빛에 물드는 눈 */
vec3 snowColor(float grain) {
  return mix(vec3(1.0, 0.99, 0.985), uHorizon, 0.06 + 0.16 * uNight + (1.0 - grain) * 0.14);
}

vec3 woolColor(vec3 normal, vec2 px, float grain, float warmth) {
  // 빛은 진짜 해와 달이 있는 쪽에서 온다
  vec2 toward = (uOrbAt.xy - px) / (uRes.y * 0.35);
  toward /= max(1.0, length(toward));
  vec3 light = normalize(vec3(toward * 0.7 + vec2(0.0, 0.5), 0.6));
  float lit = dot(normal, light);
  float tone = 0.42 + lit * 0.52 + warmth + (grain - 0.5) * 0.36;
  vec3 color = mix(uWoolDeep, uWool, smoothstep(0.05, 0.55, tone));
  color = mix(color, uWoolLight, smoothstep(0.55, 0.98, tone));
  float glint = pow(max(dot(normal, normalize(light + vec3(0.0, 0.0, 1.0))), 0.0), 9.0);
  color = mix(color, uWoolShine, smoothstep(0.5, 1.25, glint * 0.8 + (grain - 0.5) * 0.75) * 0.85);
  // 겨울에는 위를 보는 털에 눈이 쌓인다
  color = mix(color, snowColor(grain), uSeason.w * 0.92 * smoothstep(0.52, 0.8, normal.y + (grain - 0.5) * 0.45));
  // 아래쪽에는 언덕의 붉은빛이 되비친다
  return color + uHorizon * max(-normal.y, 0.0) * 0.12 * grain;
}

/** 공휴일에는 털이 스스로 물든다. heart는 속 0에서 겉 1, line은 위가 +다 */
vec3 dyeWool(vec3 wool, float heart, float line, float grain) {
  if (uDye.x + uDye.y + uDye.z < 0.01) return wool;
  const vec3 LUMA = vec3(0.3, 0.6, 0.1);
  float shade = clamp(dot(wool, LUMA) / dot(uWool, LUMA), 0.5, 1.5);
  float stray = (grain - 0.5) * 0.7;
  vec3 pole = mix(vec3(0.10, 0.31, 0.80), vec3(0.88, 0.13, 0.20), smoothstep(-0.45, 0.45, line + stray));
  float core = smoothstep(1.0, 0.1, heart + stray * 0.5 + 0.05 * sin(uTime * 1.3));
  vec3 lamp = mix(vec3(0.90, 0.27, 0.10) * shade, vec3(1.0, 0.86, 0.46), core);
  vec3 petal = mix(vec3(0.72, 0.04, 0.26), vec3(0.98, 0.62, 0.76), smoothstep(0.2, 0.95, heart + stray * 0.6)) * mix(shade, 1.0, 0.45);
  wool = mix(wool, pole * mix(shade, 1.0, 0.25), uDye.x);
  wool = mix(wool, lamp, uDye.y);
  return mix(wool, petal, uDye.z);
}

float hillTop(float x, float base, float wave, float len, float speed) {
  float t = uTime * speed;
  return uRes.y * (1.0 - base) -
         (sin(x / uUnit * len + t) + sin(x / uUnit * len * 2.3 + t * 1.4) * 0.3) * wave * uUnit;
}

/** HillScene.groundAt과 같은 식이어야 양이 땅을 딛는다 */
float groundTop(float x) {
  float u = x / uUnit;
  return uRes.y - uGround - (sin(u * 0.0085 + 0.6) * 20.0 + sin(u * 0.019) * 5.0) * uUnit;
}

void hill(inout vec3 color, vec2 px, float top, vec3 tint, vec3 lightTint, vec3 deep, float soft, float grain) {
  float depth = top - px.y;
  float edge = smoothstep(-soft, soft * 0.5, depth + (grain - 0.5) * soft * 1.3);
  // 능선은 빛을 받아 환하고, 골짜기로 갈수록 알갱이가 짙게 쌓인다
  float shade = clamp(depth / (110.0 * uUnit), 0.0, 1.0);
  float crest = 1.0 - smoothstep(0.0, 0.55, shade + (grain - 0.5) * 0.5);
  float near = exp(-pow((px.x - uGlowX * uRes.x) / (uRes.x * 0.3), 2.0));
  vec3 body = mix(tint, lightTint, crest * (0.35 + 0.45 * near));
  body = mix(body, deep, 0.5 * smoothstep(0.3, 1.1, shade + (grain - 0.5) * 0.6));
  // 눈은 능선에 두껍게 쌓이고 아래로 갈수록 성기다
  float snow = 1.0 - smoothstep(8.0, 54.0, depth / uUnit + (grain - 0.5) * 34.0);
  // 아래 글씨가 눈에 묻히지 않게 비워 둔다. 낮은 화면에는 글씨가 없다
  if (uRes.y > 460.0) snow *= smoothstep(128.0, 152.0, px.y + (grain - 0.5) * 24.0);
  body = mix(body, snowColor(near), snow * uSeason.w * 0.94);
  color = mix(color, body, edge);
}

float petal(vec2 q) {
  vec2 tip = q - vec2(4.6, 0.0);
  return length(q / vec2(4.8, 3.3)) + 0.5 * exp(-dot(tip, tip) * 0.5);
}

float leaf(vec2 q) {
  return abs(q.x) < 6.0 ? abs(q.y) / (3.0 * (1.0 - q.x * q.x / 36.0)) : 2.0;
}

vec3 leafColor(vec2 q, float pick) {
  vec3 tint = mix(vec3(0.72, 0.22, 0.10), vec3(0.96, 0.66, 0.16), pick);
  return tint * (1.0 - 0.35 * step(abs(q.y), 0.45));
}

/** 공기에 떠다니는 것: 봄 꽃잎, 여름 홀씨와 반딧불이, 가을 낙엽, 겨울 눈 */
void air(inout vec3 color, vec2 px, float near, float grain) {
  const vec2 WIND[4] = vec2[4](vec2(-13.0, -17.0), vec2(6.0, 5.0), vec2(-19.0, -27.0), vec2(-6.0, -23.0));
  const vec4 SHARE = vec4(0.42, 0.34, 0.36, 0.85);
  for (int s = 0; s < 4; s++) {
    float shown = uSeason[s];
    if (shown < 0.01) continue;
    float room = s == 3 ? 58.0 : 100.0;
    vec2 p = px / (uUnit * near) - WIND[s] * uTime;
    vec2 cell = floor(p / room);
    vec2 key = cell + vec2(near * 370.0, float(s) * 131.0);
    if (hash(key) > SHARE[s]) continue;
    float b = hash(key + 19.0), c = hash(key + 43.0);
    float turn = uTime * (0.6 + b * 0.8) + c * 6.283;
    // 흔들려도 제 칸을 벗어나지 않아야 잘리지 않는다
    vec2 d = p - (cell + 0.5 + (vec2(b, c) - 0.5) * 0.5 + vec2(sin(turn) * 0.13, 0.0)) * room;
    vec2 q = rot(turn) * d;
    q.y /= 0.35 + 0.65 * abs(cos(turn * 1.3));
    if (s == 0) {
      vec3 tint = mix(mix(vec3(0.96, 0.42, 0.58), vec3(1.0, 0.72, 0.80), uNight), vec3(1.0, 0.93, 0.93), smoothstep(-3.0, 7.0, q.x + grain * 3.0));
      color = mix(color, tint, step(grain, smoothstep(1.2, 0.75, petal(q)) * shown));
    } else if (s == 1) {
      float glow = exp(-dot(d, d) / mix(3.0, 16.0, uNight)) * (0.55 + 0.45 * sin(turn * 2.0) * uNight);
      color = mix(color, mix(vec3(1.0, 0.99, 0.94), vec3(1.0, 0.95, 0.45), uNight), step(grain, glow * 1.3 * shown));
    } else if (s == 2) {
      color = mix(color, leafColor(q, b), step(grain, smoothstep(1.2, 0.8, leaf(q)) * shown));
    } else {
      color = mix(color, snowColor(1.0), step(grain, smoothstep(1.3, 0.5, length(d) / (1.5 + 1.5 * b)) * shown));
    }
  }
}

vec4 blossom(vec2 d, float size, float spin, float pick) {
  float r = length(d) / size;
  float around = 0.82 + 0.18 * cos(atan(d.y, d.x) * 5.0 + spin);
  vec3 tint = mix(vec3(1.0, 0.97, 0.95), vec3(1.0, 0.70, 0.80), pick);
  return vec4(mix(vec3(1.0, 0.78, 0.25), tint, step(0.3, r)), smoothstep(1.15, 0.85, r / around));
}

/** 언덕에 핀 꽃과 내려앉은 낙엽. at은 능선에서 잰 깊이 */
void litter(inout vec3 color, vec2 at, float grain) {
  const float ROOM = 25.0;
  float shown = uSeason.x + uSeason.z;
  vec2 cell = floor(at / ROOM);
  if (shown < 0.01 || at.y < 0.0 || hash(cell + 607.0) > 0.52) return;
  float b = hash(cell + 211.0), c = hash(cell + 17.0);
  vec2 d = at - (cell + 0.5 + (vec2(b, c) - 0.5) * 0.45) * ROOM;
  if (uSeason.x > uSeason.z) {
    vec4 flower = blossom(d, 4.8 + b * 2.2, c * 6.0, c * 0.8);
    color = mix(color, flower.rgb, step(grain, flower.a * shown));
  } else {
    vec2 q = rot(b * 6.283) * (d * vec2(0.8, 1.15));
    color = mix(color, leafColor(q, c), step(grain, smoothstep(1.2, 0.8, leaf(q)) * shown));
  }
}

/** 바람에 눕는 여름 풀의 높이 */
float blades(vec2 px, float row) {
  float tall = 0.0;
  for (int k = 0; k < 2; k++) {
    float u = px.x / uUnit + float(k) * 3.1 + row * 11.0;
    float sway = sin(uTime * 1.3 + u * 0.02) * 1.6;
    float i = floor(u / 6.0);
    float h = hash(vec2(i, float(k) * 9.0 + row * 31.0));
    float across = abs(fract(u / 6.0) - 0.5 - sway * 0.06) * 2.0;
    tall = max(tall, (7.0 + 13.0 * h) * (1.0 - across));
  }
  return tall * uSeason.y * uUnit;
}

void main() {
  // 알갱이와 눈은 화면에 붙어 있고, 나머지는 모두 카메라로 들여다본 자리(px)에 그린다
  vec2 screen = vUv * uRes;
  vec2 px = uCam.xy + (screen - uCam.zw) / uZoom;
  const float CELL = 1.15;
  vec2 cell = floor(screen / CELL);
  float grain = hash(cell);
  float grain2 = hash(cell + 911.0);
  vec2 spray = vec2(cos(grain2 * 6.283), sin(grain2 * 6.283)) * sqrt(grain);

  // --- 하늘: 지평선으로 갈수록 데워지고, 커서 쪽 언덕 너머에서 빛이 번진다
  float up = px.y / uRes.y;
  float dither = (grain - 0.5) * 0.22;
  vec3 color = mix(uSky, uHorizon, smoothstep(0.95, 0.3, up + dither) * 0.85);
  vec2 g = (px - vec2(uGlowX * uRes.x, uRes.y * 0.34)) / vec2(max(uRes.x * 0.36, uRes.y * 0.3), uRes.y * 0.34);
  color = mix(color, uBleed, smoothstep(0.1, 1.0, exp(-dot(g, g)) + dither) * 0.62);

  // 별: 하늘의 알갱이 몇 개가 밤에만 반짝인다
  vec2 starCell = floor(screen / 2.0);
  float star = smoothstep(0.9988, 1.0, hash(starCell + 77.0)) * uNight * smoothstep(0.45, 0.8, up);
  color += star * (0.6 + 0.4 * sin(uTime * 2.0 + hash(starCell) * 40.0));

  // --- 해와 달
  vec2 o = (px - uOrbAt.xy) / uOrbAt.z;
  float od = length(o);
  color = mix(color, uOrb, smoothstep(0.15, 1.0, exp(-od * od * 0.42) + dither) * 0.45 * (1.0 - uOrbAt.w));
  // 별빛은 가운데가 작고 빛무리가 넓다
  vec3 starlight = mix(vec3(1.0, 0.74, 0.16), vec3(1.0, 0.98, 0.86), uNight);
  color = mix(color, starlight, step(grain, 0.95 * exp(-od * 0.26) * (0.92 + 0.08 * sin(uTime * 1.6))) * uOrbAt.w);
  float shimmer = uNight < 0.5 ? 0.03 * sin(atan(o.y, o.x) * 9.0 + uTime * 1.5) : 0.0;
  float disc = step(grain, smoothstep(1.14, 0.9, od + shimmer));
  vec3 orb = mix(uOrb, uOrbLight, smoothstep(0.1, 1.0, 0.55 + dot(o, vec2(-0.35, 0.6)) + (grain2 - 0.5) * 0.5));
  color = mix(color, mix(orb, starlight, uOrbAt.w), disc);

  // --- 개천절: 하늘에서 울타리로 내려오는 빛 한 줄기
  vec2 ray = vec2(px.x - uRes.x * 0.5, px.y - groundTop(uRes.x * 0.5)) / uUnit;
  if (uBeam > 0.01) {
    float fall = 1.0 - max(ray.y, 0.0) * uUnit / (uRes.y - groundTop(uRes.x * 0.5));
    float across = 1.0 - abs(ray.x) / mix(26.0, 118.0, clamp(fall, 0.0, 1.0));
    color = mix(color, vec3(1.0, 0.96, 0.80), step(grain, smoothstep(0.0, 0.75, across) * mix(0.92, 0.6, uNight) * uBeam));
  }

  // --- 언덕
  hill(color, px, hillTop(px.x, 0.62, 24.0, 0.009, 0.1), uFar, uHorizon, uMid, 16.0 * uUnit, grain);
  hill(color, px, hillTop(px.x, 0.69, 18.0, 0.012, 0.2), uMid, uFar, mix(uMid, uWool, 0.6), 13.0 * uUnit, grain2);

  air(color, screen, 0.75, grain2);

  // --- 손길: 알갱이가 빗은 쪽으로 쓸려 간다
  vec3 comb = texture(uComb, vUv).xyz;
  vec2 swept = px - comb.xy * grain2 * 30.0 * uUnit + spray * comb.z * 9.0 * uUnit;

  // --- 숫자
  if (uDigitAmount > 0.0) {
    float change = sin(uDigitMix * 3.1416);
    vec2 at = swept + spray * (change * 20.0 + (1.0 - uDigitAmount) * 90.0) * uUnit;
    bool fresh = hash(cell + 333.0) < uDigitMix;
    vec2 uv = at / uRes;
    vec2 e = 4.0 / uRes;
    vec2 here, slope;
    if (fresh) {
      here = texture(uDigitsTo, uv).rg;
      slope = vec2(texture(uDigitsTo, uv + vec2(e.x, 0.0)).r - texture(uDigitsTo, uv - vec2(e.x, 0.0)).r,
                   texture(uDigitsTo, uv + vec2(0.0, e.y)).r - texture(uDigitsTo, uv - vec2(0.0, e.y)).r);
    } else {
      here = texture(uDigitsFrom, uv).rg;
      slope = vec2(texture(uDigitsFrom, uv + vec2(e.x, 0.0)).r - texture(uDigitsFrom, uv - vec2(e.x, 0.0)).r,
                   texture(uDigitsFrom, uv + vec2(0.0, e.y)).r - texture(uDigitsFrom, uv - vec2(0.0, e.y)).r);
    }
    float bump = lumps(at / uDigitScale * 0.27);
    float away = (1.0 - here.r) / 0.5 + bump * 0.1; // 1이면 털 뭉치의 겉
    float density = here.r > 0.004 ? smoothstep(1.45, 0.84, away) : 0.0;
    density *= density * uDigitAmount;
    vec2 out2 = -slope / max(length(slope), 1e-3) * clamp(away, 0.0, 0.98);
    out2 += vec2(lumps(at / uDigitScale * 0.27 + 1.7), bump) * 0.36;
    vec3 normal = normalize(vec3(out2, sqrt(max(1.0 - dot(out2, out2), 0.04))));
    // 한 글자의 두 짝: 왼짝은 그늘 쪽, 오른짝은 빛 쪽으로 기운다
    float side = fresh ? texture(uDigitsTo, uv + spray * 9.0 / uRes).g : texture(uDigitsFrom, uv + spray * 9.0 / uRes).g;
    vec3 wool = woolColor(normal, px, grain2, mix(-0.09, 0.12, side));
    // 숫자도 같은 털이라 함께 물든다
    float wave = (px.y / uRes.y - 0.6) * 7.0 + sin(px.x / uRes.x * 7.0 + uTime * 0.6) * 0.45;
    wool = dyeWool(wool, clamp(away, 0.0, 1.0), wave, grain2);
    color = mix(color, wool, step(grain, density));
  }

  float ground = groundTop(px.x);
  float soft = mix(7.0, 2.0, uSeason.y) * uUnit;
  hill(color, px, ground + blades(px, 0.0), uFront, mix(uFront, uWoolLight, 0.55), uFront * 0.55, soft, grain);
  if (uSeason.y > 0.01) {
    // 풀은 능선 아래로도 겹겹이 자란다
    for (float row = 1.0; row < 4.0; row++) {
      float top = ground - row * row * 9.0 * uUnit;
      if (px.y < top + 24.0 * uUnit) {
        hill(color, px, top + blades(px, row), uFront, mix(uFront, uWoolLight, 0.4 * uSeason.y), uFront * 0.55, soft, grain);
      }
    }
  }
  litter(color, vec2(px.x, ground - px.y) / uUnit, grain);
  // 빛줄기가 닿은 땅
  if (uBeam > 0.01) {
    vec2 pool = vec2(ray.x, (px.y - ground) / uUnit + 10.0) / vec2(135.0, 20.0);
    color = mix(color, uOrbLight, step(grain, smoothstep(1.0, 0.1, length(pool)) * 0.62 * uBeam));
  }

  // --- 손이 지나간 자리: 노랑 → 살구 → 하늘빛 알갱이로 식는다
  float warm = comb.z;
  vec3 ember = warm > 0.5 ? mix(vec3(1.0, 0.60, 0.42), vec3(1.0, 0.84, 0.34), warm * 2.0 - 1.0)
                          : mix(vec3(0.74, 0.90, 1.0), vec3(1.0, 0.60, 0.42), warm * 2.0);
  color = mix(color, ember, step(grain, smoothstep(0.02, 0.9, warm) * 0.72) * 0.85);

  // --- 울타리
  vec2 fence = (px - vec2(uRes.x * 0.5, groundTop(uRes.x * 0.5))) / uUnit;
  float fuzz = (grain - 0.5) * 1.6;
  float rails = min(capsule(fence, vec2(-17.0, 21.0), vec2(17.0, 21.0)), capsule(fence, vec2(-17.0, 11.0), vec2(17.0, 11.0)));
  float posts = min(capsule(fence, vec2(-10.0, -3.0), vec2(-10.0, 28.0)), capsule(fence, vec2(10.0, -3.0), vec2(10.0, 28.0)));
  color = mix(color, mix(mix(uWoolShine, uHorizon, 0.25 + grain2 * 0.4), uWoolDeep, uSeason.w), smoothstep(3.0, 2.2, rails + fuzz * 0.5));
  color = mix(color, uFace, smoothstep(3.2, 2.4, posts + fuzz * 0.5));
  float drift = min(capsule(fence, vec2(-17.0, 23.6), vec2(17.0, 23.6)), min(length(fence - vec2(-10.0, 30.0)), length(fence - vec2(10.0, 30.0))) - 1.0);
  color = mix(color, snowColor(grain2), smoothstep(2.4, 1.6, drift + fuzz * 0.5) * uSeason.w);

  // --- 양의 세상은 양을 가운데 두고 동그랗게 열린다
  float reach = length(screen - uRes * vec2(0.5, 0.52));
  float shown = step(grain, smoothstep(14.0, -14.0, reach - uOpen + 14.0));

  // --- 양
  int nearest = 0;
  for (int i = 1; i < 16; i++) {
    // 작은 양은 좁은 자리만 차지해야 옆의 큰 양이 잘리지 않는다
    if (abs(px.x - uFlock[i].x) / uFlock[i].w < abs(px.x - uFlock[nearest].x) / uFlock[nearest].w) nearest = i;
  }
  vec4 sheep = uFlock[nearest];
  vec4 pose = uPose[nearest];
  float size = sheep.w;

  // 땅에 앉은 알갱이 그림자
  float floorY = groundTop(sheep.x);
  float lifted = clamp((sheep.y - floorY) / (60.0 * uUnit), 0.0, 1.0);
  vec2 below = (px - vec2(sheep.x, groundTop(px.x) - 3.0 * uUnit)) / (vec2(30.0, 5.5) * uUnit * (1.0 - lifted * 0.35));
  float shadow = smoothstep(1.2, 0.0, length(below)) * (0.75 - lifted * 0.45);
  color = mix(color, uFront * 0.35, step(grain, shadow) * 0.8);

  vec2 still = (px - sheep.xy) / size;
  // 세상이 열리기 전에는 변신하는 양만 보인다
  float solo = float(nearest == int(uHero));
  bool worn = uWorn * solo > 0.5;
  if (worn || (abs(still.x) < 62.0 && still.y > -30.0 && still.y < 80.0)) {
    mat2 upright = rot(-sheep.z);
    float lying = uMood[nearest].z;
    vec2 local = upright * still + vec2(0.0, lying * 11.0);
    // 알갱이가 몸에 붙어서 함께 걷는다
    vec2 own = floor(local * size * uZoom / CELL);
    float fleck = hash(own + 57.0);
    float fleck2 = hash(own + 1301.0);
    vec2 puffed = vec2(cos(fleck2 * 6.283), sin(fleck2 * 6.283)) * sqrt(fleck);
    float inkFuzz = (fleck - 0.5) * 1.1;
    float px1 = 0.7 / (size * uZoom);

    // 졸면 고개가 떨어졌다가 올라온다
    float beat = uMood[nearest].x;
    float doze = uMood[nearest].y;
    vec2 nod = local + vec2(0.0, doze * (2.6 + 1.8 * sin(uTime * 1.7 + beat * 20.0)));
    const vec2 NAPE = vec2(10.0, 28.0);
    nod = NAPE + rot(uMood[nearest].w * 0.95) * (nod - NAPE);

    // 다리
    float legs = 1e3;
    for (int i = 0; i < 4; i++) {
      float swing = sin(pose.x + LEG_PHASE[i]) * 7.0;
      legs = min(legs, capsule(local, vec2(LEGS[i], 15.0), mix(vec2(LEGS[i], 17.0), vec2(LEGS[i] + swing * (1.0 - lying), lying * 12.0), uBorn.x)));
    }
    float leg = smoothstep(2.3 + px1, 2.3 - px1, legs + inkFuzz * 0.6) * step(0.01, uBorn.x);
    color = mix(color, uFace, leg);
    shown = max(shown, leg * solo);

    // 몸: 뭉치마다 둥근 입체가 있고, 겉은 점으로 흩어진다
    vec2 body = local - (upright * comb.xy) * fleck2 * 14.0 + puffed * comb.z * 5.0;
    // 가을에는 털이 올라 통통해진다
    body = (body - vec2(-2.0, 17.0)) / (1.0 + 0.14 * uSeason.z) + vec2(-2.0, 17.0);
    float field = 0.0, weights = 0.0;
    vec2 bulge = vec2(0.0);
    for (int i = 0; i < 8; i++) {
      vec3 puff = worn ? uJacket[i].xyz : PUFFS[i];
      vec2 d = body - puff.xy - vec2(0.0, sin(pose.x * 2.0 + puff.x) * 0.7);
      float gap = length(d) - puff.z;
      float weight = exp(-gap * 0.42);
      field += weight;
      bulge += d / puff.z * weight * weight;
      weights += weight * weight;
    }
    float surface = -log(field) / 0.42 + lumps(body * 0.32) * 1.1;
    bulge /= max(weights, 1e-4);
    vec2 whole = (body - vec2(-2.0, 25.0)) / vec2(33.0, 24.0);
    bulge = worn ? bulge * 0.85 : bulge * 0.62 + whole * 0.5;
    bulge /= max(1.0, length(bulge) * 1.03);
    vec3 normal = normalize(vec3(bulge, sqrt(max(1.0 - dot(bulge, bulge), 0.03))));
    float density = smoothstep(5.2, -3.4, surface);
    density = density * density * 1.25;
    vec3 fleece = dyeWool(woolColor(normal, px, fleck2, -0.05), length(whole) * 1.1,
                          whole.y * 1.4 + 0.35 * sin(whole.x * 3.0 + uTime * 0.7 + beat * 6.3), fleck2);
    vec3 wool = mix(fleece, ember, smoothstep(0.05, 0.9, warm) * 0.5 * fleck);
    float alpha = step(fleck, density);

    color = mix(color, wool, alpha);
    shown = max(shown, alpha * solo);

    // 겨울 목도리: 목을 감고, 한 자락은 뒤로 나부낀다
    if (uSeason.w * uPlain > 0.01) {
      float flap = uTime * 4.5 + beat * 6.3;
      vec2 a = vec2(15.0, 22.0), b = vec2(5.0, 18.0 + 1.6 * sin(flap)), c = vec2(-6.0, 17.0 + 3.6 * sin(flap - 1.3));
      float tail = min(capsule(local, a, b), capsule(local, b, c)) - 3.5;
      float wrap = min(capsule(nod, vec2(14.0, 34.0), vec2(21.0, 15.0)), capsule(nod, vec2(21.0, 15.0), vec2(30.0, 14.5))) - 4.5;
      float knit = min(tail, wrap);
      float along = wrap < tail ? nod.y - nod.x * 0.35 : local.x;
      vec3 yarn = mix(uScarf, uWoolShine, 0.9 * smoothstep(0.1, -0.1, abs(fract(along / 8.5) - 0.5) - 0.13));
      yarn *= 0.74 + 0.3 * smoothstep(0.0, -3.0, knit) + (fleck2 - 0.5) * 0.22 - 0.16 * uNight;
      color = mix(color, yarn, step(fleck, smoothstep(0.7, -0.7, knit) * uSeason.w * uPlain * uInk));
    }

    // 얼굴, 귀, 이마 털. 태어날 때는 털 속에서 뿅 튀어나온다
    float born = step(0.01, uBorn.y);
    nod = vec2(20.0, 27.0) + (nod - vec2(20.0, 27.0)) / max(uBorn.y, 0.01);
    vec2 f = rot(0.22) * (nod - vec2(27.0, 27.5));
    vec2 look = pose.zw;
    float head = oval(f, vec2(8.6, 11.2));
    float ear = oval(rot(0.55) * (nod - vec2(16.8, 34.5)), vec2(6.6, 3.0));
    // 더우면 혀를 내밀고 헐떡인다
    float tongue = oval(f - vec2(2.4, -9.4 + 0.8 * sin(uTime * 9.0 + beat * 6.3)), vec2(2.5, 4.2));
    vec3 skin = mix(uFace, uWool, smoothstep(0.4, 1.3, dot(f, vec2(-0.03, 0.075)) + fleck2 * 0.5) * 0.3);
    float face = smoothstep(px1, -px1, min(head, ear) + inkFuzz) * born;
    color = mix(color, skin, face);
    shown = max(shown, face * solo);
    color = mix(color, vec3(1.0, 0.56, 0.60), smoothstep(px1, -px1, tongue + inkFuzz * 0.5) * uInk * smoothstep(0.3, 0.7, uFeel.y) * uPlain);
    vec2 eyes = f - look * vec2(1.3, 1.0) - vec2(1.0, 0.6);
    eyes.x = abs(eyes.x) - 2.9;
    float open = oval(eyes, vec2(1.75, max(2.7 * pose.y, 0.25)));
    color = mix(color, uEye, smoothstep(px1, -px1, open) * born);
    vec2 lock = nod + puffed * 0.8 - vec2(23.5, 38.5);
    float curlEdge = step(fleck, smoothstep(6.6, 3.6, length(lock)));
    vec2 ln = lock / 6.4;
    color = mix(color, dyeWool(woolColor(normalize(vec3(ln, 0.75)), px, fleck2, 0.05), 0.85, 1.0, fleck2), curlEdge * born);
    shown = max(shown, curlEdge * born * solo);

    // 봄에는 귀 옆에 꽃을 꽂고, 가을에는 머리에 낙엽이 앉는다
    if (uSeason.x > 0.01 && beat < 0.75) {
      vec4 flower = blossom(nod - vec2(18.5, 42.0), 6.2, beat * 9.0, beat);
      color = mix(color, flower.rgb, step(fleck, flower.a * uSeason.x * uPlain * uInk));
    }
    if (uSeason.z > 0.01 && beat < 0.75) {
      vec2 q = rot(-0.5 + beat) * (nod - vec2(20.0, 45.0)) / 1.35;
      color = mix(color, leafColor(q, 0.35 + beat * 0.8), step(fleck, smoothstep(1.2, 0.8, leaf(q)) * uSeason.z * uPlain * uInk));
    }

    // 땀방울
    for (int i = 0; i < 3; i++) {
      float p = fract(uTime * 0.75 + float(i) / 3.0 + beat);
      vec2 d = nod - vec2(27.0 - float(i) * 5.0, 42.0) - vec2((float(i) - 1.6) * 9.0 * p, 24.0 * p - 34.0 * p * p);
      float drop = length(vec2(d.x * (1.0 + max(d.y, 0.0) * 0.45), d.y * 0.72)) - 2.4;
      vec3 water = mix(vec3(0.24, 0.64, 0.94), vec3(0.92, 0.98, 1.0), smoothstep(1.3, 0.3, length(d - vec2(-0.5, 0.3))));
      color = mix(color, water, smoothstep(px1, -px1, drop) * step(p, 0.88) * smoothstep(0.1, 0.5, uFeel.y) * uPlain * uInk);
    }

    // 하얀 입김
    float puff = fract(uTime * 0.42 + beat);
    float mist = length(nod - vec2(38.0 + 11.0 * puff, 20.0 + 7.0 * puff)) / (2.6 + 7.5 * puff);
    color = mix(color, snowColor(1.0), step(fleck, smoothstep(1.2, 0.1, mist) * (1.0 - puff) * 0.85 * uSeason.w * uInk));

    // 잠꼬대
    for (int i = 0; i < 2; i++) {
      float p = fract(uTime * 0.26 + float(i) * 0.5 + beat);
      vec2 z = (nod - vec2(35.0 + 8.0 * p + 1.5 * sin(p * 9.0), 41.0 + 25.0 * p)) / (2.2 + 2.4 * p);
      float strokes = min(min(capsule(z, vec2(-1.0, 1.0), vec2(1.0, 1.0)), capsule(z, vec2(1.0, 1.0), vec2(-1.0, -1.0))), capsule(z, vec2(-1.0, -1.0), vec2(1.0, -1.0)));
      color = mix(color, uWoolShine, smoothstep(0.42, 0.26, strokes) * sin(p * 3.1416) * doze * uPlain * uInk);
    }
  }

  air(color, screen, 1.0, grain);
  air(color, screen, 1.5, grain);

  outColor = vec4((color + (grain2 - 0.5) * 0.045) * shown, shown);
}
