uniform int uSeason;
uniform float uTime;
uniform float uAmount;
uniform vec3 uTintA;
uniform vec3 uTintB;
varying vec4 vSeed;
varying float vTurn;
varying float vFar;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y = -p.y;
  float shape;
  float tone = vSeed.y;

  if (uSeason == 1) {
    // 바람에 휘는 풀잎 하나. 뿌리 쪽은 말의 점들처럼 흩어진다
    float up = p.y * 0.5 + 0.5;
    float lean = (sin(uTime * 3.0 + vSeed.z * 30.0) * 0.14 + (vSeed.x - 0.5) * 0.5 + 0.35) * up * up;
    shape = (1.0 - smoothstep(0.5, 1.0, abs(p.x + lean) / (0.12 * (1.0 - up) + 0.01))) * smoothstep(0.0, 0.45, up);
    tone = up * 0.75 + vSeed.y * 0.25;
  } else if (uSeason == 3) {
    shape = 1.0 - smoothstep(0.4, 1.0, length(p));
  } else {
    float c = cos(vTurn), s = sin(vTurn);
    vec2 q = mat2(c, s, -s, c) * p;
    // 팔랑이며 얇아졌다 넓어진다
    q.y /= 0.35 + 0.65 * abs(cos(vTurn * 1.7));
    if (uSeason == 0) {
      vec2 tip = q - vec2(0.9, 0.0);
      shape = 1.0 - smoothstep(0.6, 1.05, length(q / vec2(0.9, 0.62)) + 0.5 * exp(-dot(tip, tip) * 14.0));
      tone += q.x * 0.5;
    } else {
      shape = 1.0 - smoothstep(0.6, 1.05, abs(q.y) / max(0.42 * (1.0 - q.x * q.x), 0.001));
      tone -= 0.5 * step(abs(q.y), 0.05);
    }
  }

  // 가장자리는 매끈하게 자르지 않고 알갱이로 흩는다
  float grain = fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9898, 78.233))) * 43758.5453);
  float alpha = step(grain, shape) * uAmount * (1.0 - vFar) * 0.92;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(mix(uTintA, uTintB, clamp(tone + (grain - 0.5) * 0.3, 0.0, 1.0)), alpha);
}
