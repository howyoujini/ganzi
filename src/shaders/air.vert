attribute vec4 seed;
uniform float uTime;
uniform int uSeason;
uniform float uPixel;
varying vec4 vSeed;
varying float vTurn;
varying float vFar;

void main() {
  vSeed = seed;
  vTurn = seed.w * 6.283 + uTime * (0.7 + seed.x);

  // 카메라는 +x 쪽에 있고 말은 -z로 달린다. 그래서 공기는 +z로 흐른다
  vec3 at;
  float size;
  if (uSeason == 1) {
    // 말발굽 높이의 땅에서 자라 뒤로 흐르는 풀
    size = 6.0 + seed.w * 8.0;
    at = vec3(seed.x * 62.0 - 46.0, size * 0.5 - 55.0, mod(seed.z * 900.0 + 70.0 * uTime, 900.0) - 450.0);
  } else {
    vec3 box = vec3(170.0, 230.0, 460.0);
    vec3 wind = vec3(0.0, -9.0, 20.0);
    size = 3.4 + seed.w * 2.2;
    if (uSeason == 2) { wind = vec3(0.0, -13.0, 28.0); size = 5.5 + seed.w * 3.0; }
    if (uSeason == 3) { wind = vec3(0.0, -15.0, 16.0); size = 1.0 + seed.w * 1.7; }
    at = mod(seed.xyz * box + wind * uTime, box) - box * 0.5;
    at.x -= 50.0;
    at.yz += vec2(sin(vTurn), cos(vTurn * 0.8)) * 5.0;
  }

  vec4 view = modelViewMatrix * vec4(at, 1.0);
  vFar = smoothstep(230.0, 430.0, -view.z);
  gl_Position = projectionMatrix * view;
  gl_PointSize = size * uPixel * projectionMatrix[1][1] * 0.5 / -view.z;
}
