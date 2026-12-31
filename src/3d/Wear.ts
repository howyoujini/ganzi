import * as THREE from "three";
import type { Signs } from "../feasts";
import wearFrag from "../shaders/wear.frag";
import wearVert from "../shaders/wear.vert";
import type { Simulator } from "./Simulator";

/** 종류마다 점의 수. 순서는 wear.vert의 kind와 같다. */
const COUNTS = [
  5200, // 목에 감은 목도리
  3400, // 나부끼는 목도리 자락
  36, // 입김
  900, // 흩날리는 땀
  8, // 갈기에 꽂은 꽃
  5, // 갈기에 앉은 낙엽
  3, // 잠꼬대
  2, // 별빛: 빛무리와 한가운데
];

const WHITE = new THREE.Color(1, 1, 1);

/** 말의 몸에 붙는 것들. 달리는 말의 목과 머리를 따라다닌다. */
export class Wear {
  readonly mesh: THREE.Points;
  private material: THREE.ShaderMaterial;

  constructor() {
    const seeds: number[] = [];
    const kinds: number[] = [];
    COUNTS.forEach((count, kind) => {
      for (let i = 0; i < count; i++) {
        // x는 고르게 나눈 순서, 나머지는 아무 값
        seeds.push((i + 0.5) / count, Math.random(), Math.random(), Math.random());
        kinds.push(kind);
      }
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("seed", new THREE.Float32BufferAttribute(seeds, 4));
    geometry.setAttribute("kind", new THREE.Float32BufferAttribute(kinds, 1));
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(kinds.length * 3), 3),
    );
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixel: { value: 1 },
        uSeason: { value: new THREE.Vector4() },
        uFeel: { value: new THREE.Vector3() },
        uCrest: { value: new THREE.Vector3() },
        uThroat: { value: new THREE.Vector3() },
        uNear: { value: new THREE.Vector3() },
        uFar: { value: new THREE.Vector3() },
        uNose: { value: new THREE.Vector3() },
        uBrow: { value: new THREE.Vector3() },
        uPoll: { value: new THREE.Vector3() },
        uScarf: { value: new THREE.Color() },
        uMist: { value: new THREE.Color() },
        uCoat: { value: new THREE.Color() },
        uShine: { value: new THREE.Color() },
        uStar: { value: 0 },
      },
      vertexShader: wearVert,
      fragmentShader: wearFrag,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    this.mesh = new THREE.Points(geometry, this.material);
    this.mesh.frustumCulled = false;
  }

  update(
    simulator: Simulator,
    dt: number,
    season: number[],
    feel: number[],
    signs: Signs,
    scarf: string,
    coat: number,
    shine: number,
    onWhite: boolean,
    bufferHeight: number,
    shown: number,
  ): void {
    this.mesh.visible = shown > 0;
    const { uniforms } = this.material;
    simulator.follow(uniforms);
    uniforms.uTime.value += dt;
    uniforms.uPixel.value = bufferHeight;
    // 공휴일에는 목도리와 꽃, 낙엽, 땀, 잠꼬대를 걷고 그날의 그림 하나만 남긴다
    const plain = shown * (1 - Math.max(...Object.values(signs)));
    uniforms.uSeason.value.fromArray(season).multiplyScalar(plain);
    uniforms.uFeel.value.set(feel[0] * shown, feel[1] * plain, feel[2] * plain);
    uniforms.uStar.value = signs.star * shown;
    uniforms.uScarf.value.setStyle(scarf, THREE.LinearSRGBColorSpace);
    uniforms.uCoat.value.setHex(coat, THREE.LinearSRGBColorSpace);
    uniforms.uShine.value.setHex(shine, THREE.LinearSRGBColorSpace);
    // 흰 배경에서는 말이 번짐 효과로 옅어진다. 땀은 그 위에 그리므로 같은 만큼 옅게 한다
    if (onWhite) for (const { value } of [uniforms.uCoat, uniforms.uShine]) value.lerp(WHITE, 0.42);
    uniforms.uMist.value.setHex(onWhite ? 0xa9b8cd : 0xe8eef8, THREE.LinearSRGBColorSpace);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
