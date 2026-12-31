varying vec2 vAt;

void main() {
  // 판은 원의 두 배 크기다. 남는 자리에 빛이 번진다
  vAt = position.xy * 4.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
