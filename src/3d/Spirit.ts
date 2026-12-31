import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { easeSigns, signOf, signsOf } from "../feasts";
import type { Look } from "../look";
import { type ColorId, colorOf } from "../zodiac";
import { Air } from "./Air";
import { Orb } from "./Orb";
import { Particles } from "./Particles";
import { Simulator } from "./Simulator";
import { Wear } from "./Wear";

/** 어두운 털, 가운데 털, 밝은 털, 손이 닿은 털, 낮 배경, 밤 배경 */
const COATS: Record<ColorId, [number, number, number, number, number, number]> = {
  blue: [0x0c2a8b, 0x1a5cee, 0x24a0ff, 0xffdd44, 0xffffff, 0x1a1a1a],
  red: [0x8b160e, 0xee2311, 0xff245b, 0xffdd44, 0xffffff, 0x1a1a1a],
  gold: [0xa85a00, 0xf0a010, 0xffc62e, 0xff4a3a, 0xffffff, 0x1a1a1a],
  white: [0xb9b2c4, 0xf2edf2, 0xffffff, 0xffc4a0, 0xbfc9d6, 0x1a1a1a],
  black: [0x050406, 0x1c1920, 0x3a3542, 0xffdd44, 0xffffff, 0x6f6a78],
};

export class Spirit {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private simulator: Simulator;
  private particles: Particles;
  private air = new Air();
  private wear = new Wear();
  private orb = new Orb();
  /** 공휴일의 그림이 나타난 정도 */
  private signs = signsOf();
  private grey = new THREE.Color();
  private stillness = window.matchMedia("(prefers-reduced-motion: reduce)");

  private clock: THREE.Clock;

  private mouse: THREE.Vector2 = new THREE.Vector2();
  private mouse3d: THREE.Vector3 = new THREE.Vector3();
  private raycaster: THREE.Raycaster = new THREE.Raycaster();
  private underMouse = new THREE.Vector3();
  private pane = new THREE.Plane();
  private pointing = false;
  /** 커서가 말을 물들인 정도. 들어오고 나갈 때 서서히 바뀐다 */
  private reach = 0;
  /** 아직 다가가지 않은 휠의 양 */
  private zoom = 0;
  private frameId = 0;
  private gone = false;
  /** 첫 화면을 그릴 준비가 끝나는 때 */
  readonly ready: Promise<void>;

  constructor(
    container: HTMLElement,
    private look: Look,
  ) {
    this.container = container;
    this.clock = new THREE.Clock();

    // Setup renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // 모두 가장자리가 부드러운 점이라 효과 없이 느려지기만 한다
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setClearColor(0xffffff, 1);
    container.appendChild(this.renderer.domElement);

    // Check for required extensions
    const gl = this.renderer.getContext();
    if (!gl.getExtension("OES_texture_float")) {
      console.warn("OES_texture_float not supported");
    }

    // Setup scene
    this.scene = new THREE.Scene();

    // Setup camera
    this.camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / container.clientHeight,
      0.1,
      10000,
    );
    this.camera.position.set(0, 0, 150);

    // Setup controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.05;
    this.controls.minDistance = 100;
    this.controls.maxDistance = 200;
    // Lock vertical rotation - only allow horizontal
    this.controls.minPolarAngle = Math.PI / 2;
    this.controls.maxPolarAngle = Math.PI / 2;
    // Limit horizontal rotation
    this.controls.minAzimuthAngle = Math.PI / 3; // 60°
    this.controls.maxAzimuthAngle = (Math.PI * 2) / 3; // 120°

    // Setup simulator and particles (optimized particle count)
    this.simulator = new Simulator(this.renderer, 550 * 550);
    this.particles = new Particles(this.simulator);
    this.scene.add(this.particles.mesh, this.particles.foal, this.orb.glowing);
    this.air.scene.add(this.wear.mesh, this.orb.printed);

    // Setup post-processing
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.6, // strength - reduced
      0.3, // radius
      0.85, // threshold - higher to bloom only bright areas
    );
    this.composer.addPass(this.bloomPass);

    // Events
    this.setupEvents();

    // 초기 뷰포트에 맞게 카메라 설정
    this.updateCameraForViewport(container.clientWidth, container.clientHeight);

    this.setLook(look);

    // 준비하는 동안에는 배경만 보인다
    this.renderer.clear();
    this.ready = this.prepare().then(() => {
      if (!this.gone) this.animate();
    });
  }

  /** 셰이더를 한꺼번에 번역해 둔다. 그리면서 하나씩 기다리면 첫 화면이 1초 가까이 멈춘다. */
  private async prepare(): Promise<void> {
    const { renderer, camera, composer, bloomPass } = this;
    const quad = new THREE.PlaneGeometry(2, 2);
    const stage = (materials: THREE.Material[]) =>
      new THREE.Scene().add(...materials.map((material) => new THREE.Mesh(quad, material)));
    bloomPass.basic.map = composer.readBuffer.texture;

    // 같은 셰이더도 중간 화면에 그릴 때와 마지막 화면에 그릴 때 다르게 번역된다
    renderer.setRenderTarget(composer.readBuffer);
    const middle = [
      this.simulator.positionMaterial,
      bloomPass.materialHighPassFilter,
      ...bloomPass.separableBlurMaterials,
      bloomPass.compositeMaterial,
    ];
    const jobs = [stage(middle), this.scene].map((scene) => renderer.compileAsync(scene, camera));
    renderer.setRenderTarget(null);
    for (const scene of [stage([bloomPass.basic, bloomPass.blendMaterial]), this.air.scene]) {
      jobs.push(renderer.compileAsync(scene, camera));
    }
    await Promise.all(jobs);
    // 번역이 끝나도 셰이더마다 처음 쓸 때 조금씩 더 걸린다. 한 프레임에 하나씩 나눈다
    for (const program of renderer.info.programs ?? []) {
      program.getUniforms();
      await new Promise(requestAnimationFrame);
    }
  }

  private setupEvents(): void {
    window.addEventListener("resize", this.onResize);
    this.container.addEventListener("wheel", this.onWheel, { capture: true, passive: false });
    this.renderer.domElement.addEventListener("mousemove", this.onMouseMove.bind(this));
    this.renderer.domElement.addEventListener("mouseleave", this.onMouseLeave.bind(this));
    this.renderer.domElement.addEventListener("touchmove", this.onTouchMove.bind(this), {
      passive: false,
    });
    this.renderer.domElement.addEventListener("touchend", this.onTouchEnd.bind(this));
  }

  private onResize = (): void => {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);

    // 모바일에서 카메라 거리 조절 (세로 모드일 때 더 멀리)
    this.updateCameraForViewport(width, height);
  };

  private updateCameraForViewport(width: number, height: number): void {
    const isMobile = width < 768;
    const isPortrait = height > width;

    if (isMobile && isPortrait) {
      // 모바일 세로 모드: 카메라를 더 멀리 배치
      this.controls.minDistance = 150;
      this.controls.maxDistance = 250;
      this.camera.position.z = Math.max(this.camera.position.z, 180);
    } else if (isMobile) {
      // 모바일 가로 모드
      this.controls.minDistance = 120;
      this.controls.maxDistance = 220;
    } else {
      // 데스크톱
      this.controls.minDistance = 100;
      this.controls.maxDistance = 200;
    }
  }

  private onMouseMove(event: MouseEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.pointing = true;
  }

  private onTouchMove(event: TouchEvent): void {
    event.preventDefault();
    const touch = event.touches[0];
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((touch.clientY - rect.top) / rect.height) * 2 + 1;

    this.pointing = true;
  }

  private onMouseLeave(): void {
    this.pointing = false;
  }

  private onTouchEnd(): void {
    this.pointing = false;
  }

  /** 휠은 한 번에 크게 뛴다. 남은 만큼을 여러 프레임에 나눠 다가간다. */
  private onWheel = (event: WheelEvent): void => {
    if (event.target !== this.renderer.domElement) return;
    event.preventDefault();
    event.stopPropagation(); // OrbitControls는 휠을 받자마자 뛰어서 넘기지 않는다
    const line = [1, 16, 100][event.deltaMode] * (event.ctrlKey ? 10 : 1);
    this.zoom += event.deltaY * line * 0.0005;
  };

  /** 커서 아래의 말을 물들인다. 카메라가 돌아도 매 프레임 다시 맞춘다. */
  private updateHover(dt: number): void {
    if (this.pointing) {
      // 카메라를 마주 보고 말의 한가운데를 지나는 판에 커서를 얹는다
      this.camera.updateMatrixWorld();
      this.camera.getWorldDirection(this.pane.normal);
      this.raycaster.setFromCamera(this.mouse, this.camera);
      const under = this.raycaster.ray.intersectPlane(this.pane, this.underMouse);
      if (under) this.mouse3d.lerp(under, this.reach < 0.02 ? 1 : 1 - Math.exp(-dt * 25));
    }
    this.reach += (Number(this.pointing) - this.reach) * (1 - Math.exp(-dt * 10));
    const { x, y, z } = this.mouse3d;
    this.particles.setMousePosition(x, y, z, this.reach);
  }

  private animate = (): void => {
    this.frameId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.1);
    const time = this.clock.getElapsedTime();

    // Update controls
    const nearer = this.zoom * (1 - Math.exp(-dt * 12));
    this.zoom -= nearer;
    this.camera.position.multiplyScalar(Math.exp(nearer));
    this.controls.update();
    this.updateHover(dt);

    // 계절과 기분은 서서히 바뀐다
    const { look, simulator } = this;
    const { cold, heat, sleepy } = look.feel;
    const ease = 1 - Math.exp(-dt * 4);
    simulator.season = simulator.season.map((v, i) => v + (Number(i === look.season) - v) * ease);
    // 움직임을 줄인 환경에서는 떨지 않는다
    simulator.feel = [this.stillness.matches ? 0 : cold, heat, sleepy].map((v, i) => {
      const last = simulator.feel[i];
      return last + (v - last) * ease;
    });

    easeSigns(this.signs, look.feast, 1 - Math.exp(-dt * 2));
    simulator.signs = this.signs;
    this.dye();

    // Update simulation
    simulator.update(dt, time);

    // Update particles
    this.particles.update();
    const onWhite = this.paper === 0xffffff;
    const room = Math.tan(Math.PI / 6) * this.camera.position.length() * this.camera.aspect;
    const { taegeuk, lantern, flower } = this.signs;
    this.particles.dye(taegeuk, lantern, flower, time, !look.dark);
    this.particles.lead(this.signs.young, time, room);
    const sign = signOf(look.feast);
    const orb = sign === "sun" || sign === "moon" || sign === "beam" ? sign : undefined;
    this.orb.update(orb, this.camera, dt, onWhite);

    // Render with post-processing
    this.composer.render();
    const flow = this.stillness.matches ? 0 : dt * simulator.pace;
    this.wear.update(
      simulator,
      flow,
      simulator.season,
      simulator.feel,
      this.signs,
      colorOf(look.color).scarf,
      COATS[look.color][1],
      COATS[look.color][2],
      onWhite,
      this.renderer.domElement.height,
    );
    this.air.render(this.renderer, this.camera, dt, flow, look.season, onWhite, this.signs.grey);
  };

  setLook(look: Look): void {
    this.look = look;
    this.dye();
    this.renderer.setClearColor(this.paper, 1);
  }

  /** 고른 색으로 물들인다. 현충일에는 색이 빠진다. */
  private dye(): void {
    const [shade, middle, bright, hover] = COATS[this.look.color];
    const { color1, color2, color3, hoverColor } = this.particles.settings;
    // 흰 종이에서는 번짐 효과로 옅어지므로 더 짙은 회색을 쓴다
    const ink = this.look.dark ? 1 : 0.42;
    for (const [color, hex, grey] of [
      [color1, shade, 0.3],
      [color2, middle, 0.48],
      [color3, bright, 0.66],
    ] as const) {
      color.set(hex).lerp(this.grey.setScalar(grey * ink), 0.88 * this.signs.grey);
    }
    hoverColor.set(hover);
  }

  /** 지금 배경색 */
  get paper(): number {
    return COATS[this.look.color][this.look.dark ? 5 : 4];
  }

  /** 지금 털색 */
  get coat(): number {
    return COATS[this.look.color][1];
  }

  /** 말을 멈추고, 그 순간의 실루엣을 흑백 그림으로 돌려준다. */
  freeze(): HTMLCanvasElement {
    cancelAnimationFrame(this.frameId);
    this.orb.hide();
    // 계절은 빼고 말만 다시 그린다. preserveDrawingBuffer가 꺼져 있어서 그린 직후 같은 태스크 안에서 읽어야 한다.
    this.composer.render();

    const canvas = document.createElement("canvas");
    canvas.width = this.container.clientWidth;
    canvas.height = this.container.clientHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    ctx.drawImage(this.renderer.domElement, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    // 배경색과 다른 만큼이 말이다. 왼쪽 위 모서리는 늘 배경이다
    const paper = image.data.slice(0, 3);
    for (let i = 0; i < image.data.length; i += 4) {
      const apart = Math.max(
        Math.abs(image.data[i] - paper[0]),
        Math.abs(image.data[i + 1] - paper[1]),
        Math.abs(image.data[i + 2] - paper[2]),
      );
      image.data[i] = image.data[i + 1] = image.data[i + 2] = (apart - 12) * 1.5;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  }

  destroy(): void {
    this.gone = true;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener("resize", this.onResize);
    this.container.removeEventListener("wheel", this.onWheel, { capture: true });
    this.controls.dispose();
    this.container.removeChild(this.renderer.domElement);
    // 번역이 끝나기 전에 치우면 three.js가 사라진 셰이더를 기다리다 오류를 낸다
    this.ready.finally(() => {
      this.simulator.dispose();
      this.particles.dispose();
      this.air.dispose();
      this.wear.dispose();
      this.orb.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    });
  }
}
