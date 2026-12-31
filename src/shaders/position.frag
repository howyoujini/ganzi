precision highp float;

uniform vec2 resolution;
uniform sampler2D texturePosition;
uniform float time;
uniform float speed;
uniform float dieSpeed;
uniform float radius;
uniform float curlSize;
uniform float attraction;
uniform float initAnimation;
uniform vec3 followPoint;
uniform vec3 mousePosition;
uniform float mouseStrength;
uniform sampler2D uSurface; // 말의 꼭짓점마다 지금 자리
uniform sampler2D uFaces;   // 넓이에 비례해 면을 담은 표
uniform bool uReady;
uniform uint uFrame;

#include "./noise.glsl"
#include "./curl.glsl"

// 정수 네 개를 고르게 뒤섞는다(pcg4d)
uvec4 shuffle(uvec4 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  v ^= v >> 16u;
  v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z;
  return v;
}

/** 말이 오기 전까지 점마다 떠 있을 둥근 자리 */
vec4 onBall() {
  vec4 r = vec4(shuffle(uvec4(uvec2(gl_FragCoord.xy), 0u, 3u)) >> 8u) / 16777216.0;
  float height = 2.0 * r.y - 1.0;
  vec2 around = vec2(cos(r.x * 6.2832), sin(r.x * 6.2832)) * sqrt(1.0 - height * height);
  return vec4(vec3(around, height) * 50.0 * pow(r.z, 1.0 / 3.0), r.w);
}

/** 말의 겉면에서 아무 자리나 하나. w는 0~1의 아무 값 */
vec4 onHorse() {
  uvec4 dice = shuffle(uvec4(uvec2(gl_FragCoord.xy), uFrame, 7u));
  ivec2 side = textureSize(uFaces, 0);
  ivec3 face = ivec3(texelFetch(uFaces, ivec2(dice.x >> 16u, dice.x & 65535u) % side, 0).xyz);
  vec3 r = vec3(dice.yzw >> 8u) / 16777216.0;
  if (r.x + r.y > 1.0) r.xy = 1.0 - r.xy;
  vec3 at = texelFetch(uSurface, ivec2(face.x, 0), 0).xyz * (1.0 - r.x - r.y)
          + texelFetch(uSurface, ivec2(face.y, 0), 0).xyz * r.x
          + texelFetch(uSurface, ivec2(face.z, 0), 0).xyz * r.y;
  return vec4(at, r.z);
}

void main() {
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 positionInfo = texture2D(texturePosition, uv);
  vec4 defaultPos = uReady ? onHorse() : onBall();

  vec3 position = positionInfo.xyz;
  float life = positionInfo.a - dieSpeed;

  vec3 targetPos = defaultPos.xyz;
  float seed = defaultPos.w;

  // 80% stay on surface, 20% scatter/fly off
  float isScatter = step(0.80, seed);

  // Simplified noise calculation (reuse same noise for performance)
  vec3 noise = curl(targetPos * 0.01, time * 0.01, 0.1);

  if (life < 0.0) {
    // Core particles: tight to surface
    // Scatter particles: spread out and trail
    float scatter = mix(1.0, 6.0 + seed * 8.0, isScatter);
    vec3 scatterDir = noise + vec3(-1.0, 0.5, 0.0) * seed * isScatter;

    position = targetPos + scatterDir * scatter;
    life = mix(0.5, 0.3, isScatter) + fract(seed * 17.31 + time) * 0.5;
  } else {
    // Core: stay tight, Scatter: drift away
    float scatter = mix(1.0, 4.0 + seed * 6.0, isScatter);
    vec3 scatterDir = noise + vec3(-0.8, 0.3, (seed - 0.5) * 0.5) * isScatter;

    vec3 offsetTarget = targetPos + scatterDir * scatter;

    // Core: strong attraction, Scatter: weak attraction (drift)
    float attr = mix(0.4, 0.08, isScatter) * attraction;
    position = mix(position, offsetTarget, attr);

    // Movement: minimal for core, more for scatter
    float moveStrength = mix(0.02, 0.15, isScatter);
    position += noise * speed * moveStrength * curlSize * 10.0;
  }

  gl_FragColor = vec4(position, life);
}
