import * as THREE from "three";
import { signsOf } from "../feasts";
import positionFrag from "../shaders/position.frag";
import throughVert from "../shaders/through.vert";
import { FBOHelper } from "./FBOHelper";
import { GATHERED, Horse } from "./Horse";

/** 궤적의 좌표에서 화면의 자리로. 크기를 줄이고 옆모습이 보이게 돌려 가운데에 세운다. */
const PLACE = new THREE.Matrix4()
  .makeRotationY(Math.PI)
  .scale(new THREE.Vector3(0.36, 0.36, 0.36))
  .setPosition(0, -48, 0);

/** 몸통의 한가운데. 재킷 속으로 들어갈 때 여기로 모인다 */
const HEART = new THREE.Vector3(0, 114, -18);

export interface SimulatorSettings {
  speed: number;
  dieSpeed: number;
  radius: number;
  curlSize: number;
  attraction: number;
  amount: number;
}

export class Simulator {
  private fboHelper: FBOHelper;
  private size: number;

  private positionRenderTarget1: THREE.WebGLRenderTarget;
  private positionRenderTarget2: THREE.WebGLRenderTarget;
  private currentPositionRenderTarget: THREE.WebGLRenderTarget;

  readonly positionMaterial: THREE.ShaderMaterial;

  private horse = new Horse();
  /** 꼭짓점의 지금 자리와, 면을 고르는 표 */
  private surfaceTexture: THREE.DataTexture;
  private facesTexture: THREE.DataTexture;
  private frameCount: number = 0;

  public settings: SimulatorSettings;
  /** 봄, 여름, 가을, 겨울이 섞인 정도 */
  season = [0, 0, 0, 0];
  /** 추위, 더위, 졸음 */
  feel = [0, 0, 0];
  /** 공휴일의 그림이 나타난 정도 */
  signs = signsOf();
  /** 재킷 속으로 몸을 집어넣은 정도 */
  tuck = 0;
  /** 엎드린 정도. 쉬는 날과 세배하는 날 */
  private get down(): number {
    return Math.min(1, this.signs.rest + this.signs.bow);
  }

  constructor(renderer: THREE.WebGLRenderer, amount: number = 256 * 256) {
    this.fboHelper = new FBOHelper(renderer);
    this.size = Math.ceil(Math.sqrt(amount));

    this.settings = {
      speed: 0.5,
      dieSpeed: 0.005,
      radius: 0.5,
      curlSize: 0.01,
      attraction: 2.6,
      amount: amount,
    };

    // Create render targets for ping-pong
    this.positionRenderTarget1 = this.fboHelper.createRenderTarget(this.size, this.size);
    this.positionRenderTarget2 = this.fboHelper.createRenderTarget(this.size, this.size);
    this.currentPositionRenderTarget = this.positionRenderTarget1;

    const { places, faces, side } = this.horse;
    this.surfaceTexture = this.fboHelper.createDataTexture(places, places.length / 4, 1);
    this.facesTexture = this.fboHelper.createDataTexture(faces, side, side);

    // Create position material
    this.positionMaterial = new THREE.ShaderMaterial({
      uniforms: {
        resolution: { value: new THREE.Vector2(this.size, this.size) },
        texturePosition: { value: null },
        uSurface: { value: this.surfaceTexture },
        uFaces: { value: this.facesTexture },
        uFrame: { value: 0 },
        time: { value: 0 },
        speed: { value: this.settings.speed },
        dieSpeed: { value: this.settings.dieSpeed },
        radius: { value: this.settings.radius },
        curlSize: { value: this.settings.curlSize },
        attraction: { value: this.settings.attraction },
        mousePosition: { value: new THREE.Vector3() },
        mouseStrength: { value: 0 },
      },
      vertexShader: throughVert,
      fragmentShader: positionFrag,
    });
  }

  /** 달리는 빠르기. 더우면 처지고, 졸리면 꿈속처럼 느려진다. 쉬는 날에는 바람만 잔잔히 분다. */
  get pace(): number {
    const [, heat, sleepy] = this.feel;
    const { grey } = this.signs;
    const run = 1 + 0.12 * this.season[0] - 0.3 * heat - 0.5 * sleepy;
    return run * (1 - 0.5 * grey) * (1 - 0.65 * this.down);
  }

  /** 궤적의 좌표에 계절과 졸음에 맞는 자세를 더하고 화면의 자리로 옮긴다. 머리는 +z, 등은 +y */
  private posing(time: number): (vertex: THREE.Vector3) => void {
    const { tuck } = this;
    const [cold, heat, sleepy] = this.feel;
    const [spring, , autumn] = this.season;
    const { grey, bow } = this.signs;
    const rest = this.down;
    const { smoothstep } = THREE.MathUtils;

    // 졸거나 지치면 목이 앞으로 꺾이고, 졸 때는 꾸벅거린다
    const nod =
      sleepy * (0.42 + 0.14 * Math.sin(time * 1.5)) * (1 - 0.5 * rest) +
      heat * 0.2 +
      grey * 0.4 +
      this.greet(time) * bow;
    const breath = Math.sin(time * 1.5) * 1.6 * rest;
    // 추우면 이따금 몸서리를 치고, 봄에는 한 걸음마다 더 높이 뛴다
    const chill = cold * (0.3 + 0.7 * smoothstep(Math.sin(time * 1.4), 0, 0.7));
    const shiverZ = Math.sin(time * 58) * 2 * chill;
    const lift =
      Math.sin(time * 47) * 1.1 * chill +
      Math.abs(Math.sin(time * 1.12 * Math.PI)) * 14 * spring * (1 - sleepy) * (1 - rest);

    return (vertex) => {
      // 천고마비: 가을에는 배가 둥글게 살찐다
      if (autumn > 0.001) {
        const belly = Math.max(0, 1 - ((vertex.z + 12) / 92) ** 2) * smoothstep(vertex.y, 58, 82);
        vertex.x *= 1 + 0.35 * autumn * belly;
        vertex.y += (vertex.y - 112) * autumn * belly * (vertex.y < 112 ? 0.5 : 0.1);
      }
      if (nod > 0 && vertex.z > 38 && vertex.y > 104) {
        const angle = nod * smoothstep(vertex.z, 38, 92) * smoothstep(vertex.y, 104, 124);
        const [y, z] = [vertex.y - 132, vertex.z - 42];
        vertex.y = 132 + y * Math.cos(angle) - z * Math.sin(angle);
        vertex.z = 42 + z * Math.cos(angle) + y * Math.sin(angle);
      }
      // 쉬는 날과 세배하는 날에는 다리를 접고 엎드려 천천히 숨을 쉰다
      if (rest > 0.001) {
        const leg = 64 - vertex.y;
        if (leg > 0) {
          vertex.y += leg * 0.94 * rest;
          vertex.z *= 1 - 0.25 * rest * Math.min(1, leg / 40);
        } else {
          vertex.y += breath * Math.min(1, -leg / 40);
        }
        vertex.y -= (56 + 0.45 * Math.max(0, -62 - vertex.z)) * rest;
      }
      // 다리부터 쏙 넣고, 머리와 꼬리를 넣은 다음 몸을 웅크린다
      if (tuck > 0) {
        const { y, z } = vertex;
        const from = y < 88 ? 0 : z > 60 || z < -92 ? 0.35 : 0.6;
        const reach = from === 0.6 ? 0.45 : 0.85;
        vertex.lerp(HEART, reach * smoothstep(tuck, from, from + 0.4));
      }
      vertex.z += shiverZ;
      vertex.y += lift;
      vertex.applyMatrix4(PLACE);
    };
  }

  trunk(half: number, target: THREE.Vector3): THREE.Vector3 {
    return this.horse.trunk(half, target);
  }

  /** 목과 머리의 지금 자리를 채운다 */
  follow(places: Record<string, { value: unknown }>): void {
    this.horse.follow(places);
  }

  get positionTexture(): THREE.Texture {
    return this.currentPositionRenderTarget.texture;
  }

  get textureSize(): number {
    return this.size;
  }

  setMousePosition(x: number, y: number, z: number, strength: number): void {
    this.positionMaterial.uniforms.mousePosition.value.set(x, y, z);
    this.positionMaterial.uniforms.mouseStrength.value = strength;
  }

  /** 7초에 한 번 고개를 땅까지 숙였다가 천천히 든다. */
  private greet(time: number): number {
    const { smoothstep } = THREE.MathUtils;
    const beat = time % 7;
    return 1.15 * smoothstep(beat, 1, 2.6) * (1 - smoothstep(beat, 4.4, 6));
  }

  /** 엎드리는 날에는 다리가 몸 밑에 모인 순간까지만 달리고 멈춘다. */
  private stride(step: number): number {
    if (this.down < 0.02) return step;
    const left = (GATHERED - (this.horse.beat % 1) + 1) % 1;
    return left > 0.99 ? 0 : Math.min(step * 3, left);
  }

  update(dt: number, time: number): void {
    this.frameCount++;

    // 1초에 한 걸음씩 달린다
    this.horse.beat += this.stride(dt * this.pace);
    this.horse.move(this.posing(time));
    this.surfaceTexture.needsUpdate = true;

    // Swap render targets
    const temp = this.currentPositionRenderTarget;
    this.currentPositionRenderTarget =
      this.currentPositionRenderTarget === this.positionRenderTarget1
        ? this.positionRenderTarget2
        : this.positionRenderTarget1;

    // Update uniforms
    this.positionMaterial.uniforms.texturePosition.value = temp.texture;
    this.positionMaterial.uniforms.time.value = time;
    this.positionMaterial.uniforms.uFrame.value = this.frameCount;
    this.positionMaterial.uniforms.speed.value = this.settings.speed;
    this.positionMaterial.uniforms.dieSpeed.value = this.settings.dieSpeed;
    this.positionMaterial.uniforms.radius.value = this.settings.radius;
    this.positionMaterial.uniforms.curlSize.value = this.settings.curlSize;
    this.positionMaterial.uniforms.attraction.value = this.settings.attraction;

    // Render new positions
    this.fboHelper.render(this.positionMaterial, this.currentPositionRenderTarget);
  }

  dispose(): void {
    this.positionRenderTarget1.dispose();
    this.positionRenderTarget2.dispose();
    this.surfaceTexture.dispose();
    this.facesTexture.dispose();
    this.positionMaterial.dispose();
  }
}
