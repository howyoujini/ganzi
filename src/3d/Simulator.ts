import * as THREE from "three";
import { signsOf } from "../feasts";
import positionFrag from "../shaders/position.frag";
import throughVert from "../shaders/through.vert";
import { MeshSampler } from "../utils/MeshSampler";
import { FBOHelper } from "./FBOHelper";
import { type HorseData, HorseLoader } from "./HorseLoader";

/** 모델에서 목과 머리의 자리를 알려 주는 꼭짓점 번호. 두 개면 그 가운데다. */
const ANCHORS = {
  uCrest: [83, 84],
  uThroat: [72, 73],
  uNear: [376, 377],
  uFar: [31, 33],
  uNose: [115, 115],
  uBrow: [104, 104],
  uPoll: [87, 87],
};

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

  private followPoint: THREE.Vector3 = new THREE.Vector3();
  private followPointTime: number = 0;
  private initAnimation: number = 0;

  // Horse animation
  private horseLoader: HorseLoader;
  private horseData: HorseData | null = null;
  private meshSampler: MeshSampler | null = null;
  /** 꼭짓점의 지금 자리와, 면을 고르는 표 */
  private surfaceTexture: THREE.DataTexture | null = null;
  private facesTexture: THREE.DataTexture | null = null;
  private meshMatrix = new THREE.Matrix4();
  private horseScene: THREE.Group = new THREE.Group();
  private isHorseLoaded: boolean = false;
  private frameCount: number = 0;

  public settings: SimulatorSettings;
  /** 봄, 여름, 가을, 겨울이 섞인 정도 */
  season = [0, 0, 0, 0];
  /** 추위, 더위, 졸음 */
  feel = [0, 0, 0];
  /** 공휴일의 그림이 나타난 정도 */
  signs = signsOf();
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

    // Create position material
    this.positionMaterial = new THREE.ShaderMaterial({
      uniforms: {
        resolution: { value: new THREE.Vector2(this.size, this.size) },
        texturePosition: { value: null },
        uSurface: { value: null },
        uFaces: { value: null },
        uReady: { value: false },
        uFrame: { value: 0 },
        time: { value: 0 },
        speed: { value: this.settings.speed },
        dieSpeed: { value: this.settings.dieSpeed },
        radius: { value: this.settings.radius },
        curlSize: { value: this.settings.curlSize },
        attraction: { value: this.settings.attraction },
        initAnimation: { value: 0 },
        followPoint: { value: this.followPoint },
        mousePosition: { value: new THREE.Vector3() },
        mouseStrength: { value: 0 },
      },
      vertexShader: throughVert,
      fragmentShader: positionFrag,
    });

    // Load horse model
    this.horseLoader = new HorseLoader();
    this.loadHorse();
  }

  private async loadHorse(): Promise<void> {
    try {
      console.log("Loading horse model...");
      this.horseData = await this.horseLoader.loadDefaultHorse();

      // Create mesh sampler from the loaded mesh
      const sampler = new MeshSampler(this.horseData.mesh);
      this.meshSampler = sampler;
      const { places, faces, side } = sampler;
      this.surfaceTexture = this.fboHelper.createDataTexture(places, places.length / 4, 1);
      this.facesTexture = this.fboHelper.createDataTexture(faces, side, side);

      // Setup horse scene
      this.horseScene.add(this.horseData.scene);
      this.horseScene.scale.setScalar(0.6);
      this.horseScene.rotation.y = Math.PI / 2; // Face right
      this.horseScene.position.set(0, -30, 0);
      this.horseScene.visible = false;

      // Initial sample
      this.updateHorsePositions(0);
      const { uniforms } = this.positionMaterial;
      uniforms.uSurface.value = this.surfaceTexture;
      uniforms.uFaces.value = this.facesTexture;
      uniforms.uReady.value = true;
      this.isHorseLoaded = true;
      this.initAnimation = 0;

      console.log("Horse model loaded successfully!");
    } catch (error) {
      console.error("Failed to load horse model:", error);
    }
  }

  /** 달리는 빠르기. 더우면 처지고, 졸리면 꿈속처럼 느려진다. 쉬는 날에는 바람만 잔잔히 분다. */
  get pace(): number {
    const [, heat, sleepy] = this.feel;
    const { grey } = this.signs;
    const run = 1 + 0.12 * this.season[0] - 0.3 * heat - 0.5 * sleepy;
    return run * (1 - 0.5 * grey) * (1 - 0.65 * this.down);
  }

  /** 모델 좌표에서 계절과 졸음에 맞는 자세를 더한다. 머리는 +z, 등은 +y */
  private pose(vertex: THREE.Vector3, time: number): void {
    const [cold, heat, sleepy] = this.feel;
    const [spring, , autumn] = this.season;
    const { grey, bow } = this.signs;
    const rest = this.down;
    const { smoothstep } = THREE.MathUtils;

    // 천고마비: 가을에는 배가 둥글게 살찐다
    const belly = Math.max(0, 1 - ((vertex.z + 12) / 92) ** 2) * smoothstep(vertex.y, 58, 82);
    vertex.x *= 1 + 0.35 * autumn * belly;
    vertex.y += (vertex.y - 112) * autumn * belly * (vertex.y < 112 ? 0.5 : 0.1);

    // 졸거나 지치면 목이 앞으로 꺾이고, 졸 때는 꾸벅거린다
    const nod =
      sleepy * (0.42 + 0.14 * Math.sin(time * 1.5)) * (1 - 0.5 * rest) +
      heat * 0.2 +
      grey * 0.4 +
      this.greet(time) * bow;
    const neck = smoothstep(vertex.z, 38, 92) * smoothstep(vertex.y, 104, 124);
    if (neck > 0 && nod > 0) {
      const angle = nod * neck;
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
        vertex.y += Math.sin(time * 1.5) * 1.6 * rest * Math.min(1, -leg / 40);
      }
      vertex.y -= (56 + 0.45 * Math.max(0, -62 - vertex.z)) * rest;
    }

    // 추우면 이따금 몸서리를 치고, 봄에는 한 걸음마다 더 높이 뛴다
    const chill = cold * (0.3 + 0.7 * smoothstep(Math.sin(time * 1.4), 0, 0.7));
    vertex.z += Math.sin(time * 58) * 2 * chill;
    vertex.y += Math.sin(time * 47) * 1.1 * chill;
    vertex.y += Math.abs(Math.sin(time * 1.12 * Math.PI)) * 14 * spring * (1 - sleepy) * (1 - rest);
  }

  /** 목과 머리의 지금 자리를 채운다. 모델이 아직 없으면 false */
  follow(places: Record<string, { value: unknown }>): boolean {
    if (!this.meshSampler || !this.isHorseLoaded) return false;
    const other = new THREE.Vector3();
    for (const [name, [a, b]] of Object.entries(ANCHORS)) {
      const place = places[name].value as THREE.Vector3;
      this.meshSampler.vertexAt(a, place).lerp(this.meshSampler.vertexAt(b, other), 0.5);
    }
    return true;
  }

  private updateHorsePositions(time: number): void {
    if (!this.meshSampler || !this.horseData || !this.surfaceTexture) return;

    // Apply scene transforms
    this.horseScene.updateMatrixWorld(true);
    const matrix = this.meshMatrix.multiplyMatrices(
      this.horseScene.matrixWorld,
      this.horseData.mesh.matrixWorld,
    );
    this.meshSampler.morph((vertex) => {
      this.pose(vertex, time);
      vertex.applyMatrix4(matrix);
    });
    this.surfaceTexture.needsUpdate = true;
  }

  get positionTexture(): THREE.Texture {
    return this.currentPositionRenderTarget.texture;
  }

  get textureSize(): number {
    return this.size;
  }

  get scene(): THREE.Group {
    return this.horseScene;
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
    const action = this.horseData?.action;
    if (!action || this.down < 0.02) return step;
    const left = (0.55 - action.time / action.getClip().duration + 1) % 1;
    return left > 0.99 ? 0 : Math.min(step * 3, left);
  }

  update(dt: number, time: number): void {
    this.frameCount++;

    // Update horse animation
    if (this.horseData?.mixer) {
      this.horseData.mixer.update(this.stride(dt * this.pace));

      if (this.isHorseLoaded) this.updateHorsePositions(time);
    }

    // Update init animation
    this.initAnimation = Math.min(1, this.initAnimation + dt * 0.5);

    // Keep follow point at origin for horse shape
    if (this.isHorseLoaded) {
      this.followPoint.set(0, 0, 0);
    } else {
      // Auto-rotate for sphere mode
      this.followPointTime += dt * 0.3;
      const autoX = Math.cos(this.followPointTime) * 30;
      const autoY = Math.sin(this.followPointTime * 0.7) * 20;
      const autoZ = Math.sin(this.followPointTime * 0.5) * 30;

      this.followPoint.x += (autoX - this.followPoint.x) * 0.02;
      this.followPoint.y += (autoY - this.followPoint.y) * 0.02;
      this.followPoint.z += (autoZ - this.followPoint.z) * 0.02;
    }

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
    this.positionMaterial.uniforms.initAnimation.value = this.initAnimation;
    this.positionMaterial.uniforms.followPoint.value = this.followPoint;

    // Render new positions
    this.fboHelper.render(this.positionMaterial, this.currentPositionRenderTarget);
  }

  dispose(): void {
    this.positionRenderTarget1.dispose();
    this.positionRenderTarget2.dispose();
    this.surfaceTexture?.dispose();
    this.facesTexture?.dispose();
    this.positionMaterial.dispose();
  }
}
