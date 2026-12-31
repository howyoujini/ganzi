precision highp float;

uniform sampler2D texturePosition;
uniform float pointSize;
uniform vec3 mousePosition;
uniform float mouseStrength;
uniform float uTime;
uniform float uAway; // 띠가 바뀔 때 먼지로 흩어진 정도

varying float vLife;
varying vec3 vPosition;
varying float vSize;
varying float vMouseDist;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

void main() {
  int side = textureSize(texturePosition, 0).x;
  ivec2 seat = ivec2(gl_VertexID % side, gl_VertexID / side);
  vec4 positionInfo = texelFetch(texturePosition, seat, 0);
  float sizeVar = hash((vec2(seat) + 0.5) / float(side));

  // 말은 달리던 그대로 뒤로 흩날린다. 점마다 떠나는 때가 다르고, 멀리 간 점부터 사라진다
  float blown = smoothstep(sizeVar * 0.45, sizeVar * 0.45 + 0.55, uAway);
  if (blown > 0.0) {
    float stray = fract(sizeVar * 57.31);
    float fate = fract(sizeVar * 311.7);
    vec3 p = positionInfo.xyz;
    vec3 swirl = vec3(sin(p.y * 0.05 + uTime + stray * 3.0),
                      sin(p.z * 0.045 + uTime * 0.8 + fate * 4.0),
                      cos(p.y * 0.05 - uTime * 0.7 + stray * 4.0));
    positionInfo.xyz += blown * (swirl * 13.0 + vec3((fate - 0.5) * 40.0, stray * 52.0 - 16.0, 6.0 + 62.0 * fate * stray));
    if (stray < smoothstep(0.45, 1.0, uAway) * 0.65) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
  }
  vLife = positionInfo.w;
  vPosition = positionInfo.xyz;

  // Calculate mouse distance
  float mouseDist = length(positionInfo.xyz - mousePosition);
  float mouseRadius = 30.0;
  vMouseDist = mouseStrength * smoothstep(mouseRadius, 0.0, mouseDist);

  vec4 mvPosition = modelViewMatrix * vec4(positionInfo.xyz, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Size variation for visual interest
  vSize = sizeVar;

  // Particle size: mostly uniform with some variation
  float sizeMult = 0.8 + sizeVar * 0.5; // 0.8 - 1.3 range

  float size = pointSize * sizeMult;
  gl_PointSize = size * (300.0 / length(mvPosition.xyz));
  gl_PointSize *= smoothstep(0.0, 0.1, vLife) * (1.0 - 0.35 * blown);
  gl_PointSize = max(gl_PointSize, 1.5); // Minimum size for visibility
}
