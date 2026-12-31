precision highp float;

uniform vec3 color1;
uniform vec3 color2;
uniform vec3 color3;
uniform vec3 hoverColor;
uniform vec3 uDye; // 태극, 등불, 무궁화
uniform float uTime;
uniform float uOnWhite; // 흰 종이에서는 번짐 효과로 옅어지므로 더 짙게 물들인다

varying float vLife;
varying vec3 vPosition;
varying float vSize;
varying float vMouseDist;

void main() {
  vec2 center = gl_PointCoord - vec2(0.5);
  float dist = length(center);

  if (dist > 0.5) discard;

  // Sharp, defined particle edges
  float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
  alpha *= smoothstep(0.0, 0.1, vLife);

  // Solid core with soft edge
  float core = 1.0 - smoothstep(0.0, 0.25, dist);
  alpha = mix(alpha * 0.7, 1.0, core);

  // 3-color gradient based on life and size
  float t = vLife * 0.6 + vSize * 0.4;
  vec3 color;
  if (t < 0.5) {
    color = mix(color1, color2, t * 2.0);
  } else {
    color = mix(color2, color3, (t - 0.5) * 2.0);
  }

  // 공휴일에는 점이 스스로 물든다. 경계는 점마다 조금씩 어긋나 부드럽게 섞인다
  float stray = vSize - 0.5;
  if (uDye.x > 0.0) {
    float line = vPosition.y + 6.0 - sin(vPosition.z * 0.05 + uTime * 0.7) * 10.0 + stray * 16.0;
    vec3 red = mix(vec3(0.42, 0.01, 0.005), vec3(1.0, 0.02, 0.07), t);
    vec3 blue = mix(vec3(0.004, 0.03, 0.34), vec3(0.015, 0.2, 1.0), t);
    color = mix(color, mix(blue, red, smoothstep(-9.0, 9.0, line)), uDye.x);
  }
  float heart = length((vPosition - vec3(0.0, -6.0, -6.0)) * vec3(1.0, 1.25, 0.8));
  if (uDye.y > 0.0) {
    float lit = exp(-pow((heart + stray * 12.0) / (25.0 + 3.0 * sin(uTime * 1.3)), 2.0));
    color = mix(color, mix(vec3(1.0, 0.36, 0.03), vec3(1.0, 0.72, 0.20), lit) * mix(vec3(1.0), vec3(1.0, 0.55, 0.3), uOnWhite), smoothstep(0.02, 0.6, lit) * uDye.y);
  }
  if (uDye.z > 0.0) {
    vec3 petal = mix(vec3(0.42, 0.0, 0.07), vec3(1.0, 0.36, 0.56), smoothstep(6.0, 46.0, heart + stray * 14.0));
    color = mix(color, petal * mix(vec3(1.0), vec3(1.0, 0.45, 0.6), uOnWhite), uDye.z);
  }

  // Mouse hover color change
  color = mix(color, hoverColor, vMouseDist * 0.9);
  alpha = mix(alpha, 1.0, vMouseDist * 0.3);

  gl_FragColor = vec4(color, alpha);
}
