precision highp float;

uniform sampler2D texturePosition;
uniform float pointSize;
uniform vec3 mousePosition;
uniform float mouseStrength;
uniform float uTime;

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
  gl_PointSize *= smoothstep(0.0, 0.1, vLife);
  gl_PointSize = max(gl_PointSize, 1.5); // Minimum size for visibility
}
