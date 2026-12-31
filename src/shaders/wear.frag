uniform vec3 uScarf;
uniform vec3 uMist;
uniform vec3 uCoat, uShine; // 말의 가운데 털색과 밝은 털색
varying float vKind;
varying float vTone;
varying float vAlpha;
varying float vSeed;

float stroke(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  p.y = -p.y;
  float grain = fract(sin(dot(floor(gl_FragCoord.xy / 1.5), vec2(12.9898, 78.233))) * 43758.5453);
  float shape = 1.0 - smoothstep(0.6, 1.0, length(p));
  vec3 color = uMist;

  if (vKind < 1.5) {
    // 털실 줄무늬
    float stripe = step(0.68, fract(vTone));
    color = mix(uScarf, vec3(1.0, 0.95, 0.86), stripe * 0.9) * (0.72 + 0.34 * vSeed);
  } else if (vKind < 2.5) {
    shape = step(grain, (1.0 - length(p)) * 0.9);
  } else if (vKind < 3.5) {
    color = mix(uCoat, uShine, vSeed);
  } else if (vKind < 4.5) {
    float r = length(p) / 0.92;
    float around = 0.82 + 0.18 * cos(atan(p.y, p.x) * 5.0 + vSeed * 6.0);
    shape = step(grain, 1.0 - smoothstep(0.8, 1.1, r / around));
    color = mix(vec3(1.0, 0.76, 0.22), mix(vec3(1.0, 0.86, 0.90), vec3(0.98, 0.54, 0.69), vTone), step(0.3, r));
  } else if (vKind < 5.5) {
    float turn = vSeed * 2.4 - 1.2;
    vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    shape = step(grain, 1.0 - smoothstep(0.7, 1.05, abs(q.y) / max(0.5 * (1.0 - q.x * q.x), 0.001)));
    color = mix(vec3(0.80, 0.32, 0.10), vec3(0.97, 0.70, 0.18), vTone) * (1.0 - 0.35 * step(abs(q.y), 0.06));
  } else if (vKind > 6.5) {
    float r = length(p);
    shape = float(grain < (vTone < 0.5 ? pow(max(1.0 - r, 0.0), 2.4) * 0.6 : smoothstep(1.0, 0.2, r)));
    color = mix(vec3(1.0, 0.78, 0.38), vec3(1.0, 0.95, 0.76), vTone);
  } else {
    float line = min(min(stroke(p, vec2(-0.55, 0.55), vec2(0.55, 0.55)), stroke(p, vec2(0.55, 0.55), vec2(-0.55, -0.55))),
                     stroke(p, vec2(-0.55, -0.55), vec2(0.55, -0.55)));
    shape = 1.0 - smoothstep(0.13, 0.22, line);
  }
  if (shape * vAlpha < 0.01) discard;
  gl_FragColor = vec4(color, shape * vAlpha);
}
