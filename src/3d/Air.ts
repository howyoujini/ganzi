import * as THREE from "three";
import airFrag from "../shaders/air.frag";
import airVert from "../shaders/air.vert";

/** 계절마다 점의 수와 두 가지 색. 흰 배경에서는 눈이 보이도록 푸른 그늘색을 쓴다. */
const AIR = [
  { count: 190, light: [0xee7f9f, 0xffb9c9], dark: [0xe58aa4, 0xffd9e1] },
  { count: 5200, light: [0x4c8f45, 0xb3c95a], dark: [0x24523a, 0x7f9f45] },
  { count: 130, light: [0xb8401a, 0xe8a028], dark: [0xb84a1c, 0xe39a2c] },
  { count: 850, light: [0x9fb1ca, 0xc3cfe0], dark: [0x9aa6bb, 0xe8eef8] },
];
const MOST = Math.max(...AIR.map(({ count }) => count));

/** 말 둘레의 계절: 봄 꽃잎, 여름 풀밭, 가을 낙엽, 겨울 눈. 말이 달리는 만큼 뒤로 흐른다. */
export class Air {
  readonly scene = new THREE.Scene();
  private mesh: THREE.Points;
  private material: THREE.ShaderMaterial;
  private season = -1;
  private amount = 0;
  private dull = new THREE.Color();

  constructor() {
    const geometry = new THREE.BufferGeometry();
    const seeds = new Float32Array(MOST * 4).map(() => Math.random());
    geometry.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
    // three.js는 position이 있어야 점의 수를 안다
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MOST * 3), 3));
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSeason: { value: 0 },
        uAmount: { value: 0 },
        uPixel: { value: 1 },
        uTintA: { value: new THREE.Color() },
        uTintB: { value: new THREE.Color() },
      },
      vertexShader: airVert,
      fragmentShader: airFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    this.mesh = new THREE.Points(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /**
   * 번짐 효과가 흰 배경에서 옅은 색을 지우므로, 다 그린 화면 위에 덧그린다.
   * flow는 말의 빠르기에 맞춰 흐른 시간이다.
   */
  render(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
    dt: number,
    flow: number,
    season: number,
    onWhite: boolean,
    grey: number,
  ): void {
    const { uniforms } = this.material;
    // 앞 계절이 다 사라진 뒤에 다음 계절이 들어온다
    if (this.season !== season && this.amount < 0.02) this.season = season;
    const goal = this.season === season ? 1 : 0;
    this.amount += (goal - this.amount) * (1 - Math.exp(-dt * 5));
    if (this.season < 0) return;

    const { count, light, dark } = AIR[this.season];
    const [a, b] = onWhite ? light : dark;
    this.mesh.geometry.setDrawRange(0, count);
    uniforms.uTintA.value.setHex(a, THREE.LinearSRGBColorSpace);
    uniforms.uTintB.value.setHex(b, THREE.LinearSRGBColorSpace);
    // 현충일에는 풀빛도 함께 가라앉는다
    for (const { value } of [uniforms.uTintA, uniforms.uTintB]) {
      value.lerp(this.dull.setScalar(value.r * 0.3 + value.g * 0.6 + value.b * 0.1), 0.75 * grey);
    }
    uniforms.uSeason.value = this.season;
    uniforms.uAmount.value = this.amount;
    uniforms.uPixel.value = renderer.domElement.height;
    uniforms.uTime.value += flow;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, camera);
    renderer.autoClear = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
