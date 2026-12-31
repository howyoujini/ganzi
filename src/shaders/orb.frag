uniform vec3 uDeep;
uniform vec3 uLight;
uniform float uAmount;
uniform int uKind;      // 해, 달, 빛줄기
uniform float uOnWhite; // 흰 종이에는 곱해서 물들인다
varying vec2 vAt;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  float d = length(vAt);
  vec2 cell = floor(gl_FragCoord.xy / 1.5);
  float grain = hash(cell);
  float grain2 = hash(cell + 31.7);
  // 해는 아래쪽이 알갱이로 스러진다
  float sink = uKind == 0 ? smoothstep(-0.75, 0.35, vAt.y) : 1.0;
  // step은 난수가 0인 점을 빈자리에도 찍는다
  float disc = float(grain < smoothstep(1.05, 0.93, d) * sink);
  float halo = smoothstep(1.9, 0.8, d);
  float glow = float(grain2 < halo * halo * 0.34 * sink);
  float tone = clamp(0.55 + dot(vAt, vec2(-0.2, 0.5)) + (grain2 - 0.5) * 0.5, 0.0, 1.0);
  if (uKind == 2) {
    // 위에서 좁게 시작해 말에게 퍼지고, 땅에 닿은 자리가 둥글게 밝다
    float fall = (2.0 - vAt.y) / 3.0;
    float across = 1.0 - abs(vAt.x) / mix(0.12, 0.85, fall);
    float reach = smoothstep(-1.05, -0.7, vAt.y) * smoothstep(2.0, 1.2, vAt.y);
    float pool = smoothstep(1.0, 0.2, length((vAt - vec2(0.0, -0.86)) / vec2(1.05, 0.15)));
    disc = float(grain < max(smoothstep(0.0, 0.8, across) * reach * 0.62, pool * 0.8));
    glow = 0.0;
    tone = clamp(0.35 + 0.5 * across + (grain2 - 0.5) * 0.6, 0.0, 1.0);
  }
  float alpha = max(disc, glow * 0.6) * uAmount;
  if (alpha < 0.01) discard;
  vec3 color = mix(uDeep, uLight, tone);
  gl_FragColor = uOnWhite > 0.5 ? vec4(mix(vec3(1.0), color, alpha), 1.0) : vec4(pow(color, vec3(1.8)) * 0.85, alpha); // 번짐 효과가 더해져도 금빛이 남는다
}
