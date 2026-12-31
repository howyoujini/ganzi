import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { type Body, OPENED, rewound, STITCH, smooth, TUCK, TUCKED } from "../change";
import { easeSigns, signOf, signsOf } from "../feasts";
import type { Look } from "../look";
import { Strain } from "../utils/strain";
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
  /** 번짐을 더하기 전의 그림. 깊이는 쓰지 않아서 두지 않는다 */
  private picture = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: THREE.UnsignedByteType,
    colorSpace: THREE.SRGBColorSpace,
  });
  private bloomPass: UnrealBloomPass;

  private simulator: Simulator;
  private particles: Particles;
  private air = new Air();
  private wear = new Wear();
  private orb = new Orb();
  /** 공휴일의 그림이 나타난 정도 */
  private signs = signsOf();
  private grey = new THREE.Color();
  private tint = new THREE.Color();
  /** 배경이 지금 띠는 종이색(sRGB) */
  private page = new THREE.Color();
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
  /** 처음에 말을 바라보는 거리. 화면이 눕거나 서면 바뀐다 */
  private home = 0;
  /** 말을 아래로 내려 가운데에 목표를 적을 자리를 낸다 */
  private poster = false;
  /** 좁은 화면에서 고르는 창이 아래를 덮는 동안 말을 위로 올린 정도 */
  private lift = 0;
  private narrow = false;
  private gone = false;
  /** 양이 되는 중인지(1) 양에서 돌아오는 중인지(-1), 그리고 흐른 시간 */
  private going = 0;
  private passed = 0;
  private front = new THREE.Vector3();
  private rear = new THREE.Vector3();
  private strain = new Strain();
  private density = Math.min(window.devicePixelRatio, 2);
  /** 첫 화면을 그릴 준비가 끝나는 때 */
  readonly ready: Promise<void>;

  constructor(
    container: HTMLElement,
    private look: Look,
    private first = false,
  ) {
    this.container = container;
    this.clock = new THREE.Clock();

    // Setup renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // 모두 가장자리가 부드러운 점이라 효과 없이 느려지기만 한다
      depth: false,
    });
    this.renderer.setPixelRatio(this.density);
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
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.6, // strength - reduced
      0.3, // radius
      0.85, // threshold - higher to bloom only bright areas
    );
    this.bloomPass.renderToScreen = true;
    const { renderTargetBright, renderTargetsHorizontal, renderTargetsVertical } = this.bloomPass;
    for (const target of [
      renderTargetBright,
      ...renderTargetsHorizontal,
      ...renderTargetsVertical,
    ]) {
      target.depthBuffer = false;
    }
    this.fit(container.clientWidth, container.clientHeight);

    // Events
    this.setupEvents();

    // 초기 뷰포트에 맞게 카메라 설정
    this.updateCameraForViewport(container.clientWidth, container.clientHeight);

    this.setLook(look);
    this.dye(1);
    this.backdrop();

    // 준비하는 동안에는 배경만 보인다
    this.renderer.clear();
    this.ready = this.prepare();
  }

  /** 달리기 시작한다. 양에서 넘어왔으면 양털 속에서 튀어나온다. */
  start(arriving: boolean): void {
    if (this.gone) return;
    this.clock.getDelta(); // 준비하느라 흐른 시간은 세지 않는다
    if (arriving && !this.stillness.matches) this.going = -1;
    this.animate();
  }

  /** 달리던 채로 재킷을 입고, 그 속으로 들어간다. */
  leave(): void {
    if (!this.stillness.matches) this.going = 1;
  }

  /** 재킷이 달리는 몸을 따라다니도록 몸통의 자리를 알려준다 */
  get body(): Body {
    const { camera } = this;
    const { clientWidth: width, clientHeight: height } = this.container;
    const rear = this.simulator.trunk(0, this.rear).project(camera);
    const front = this.simulator.trunk(1, this.front).project(camera);
    const across = ((front.x - rear.x) * width) / 2;
    const up = ((front.y - rear.y) * height) / 2;
    return {
      x: ((front.x + rear.x + 2) * width) / 4,
      y: ((2 - front.y - rear.y) * height) / 4,
      scale: height / (2 * Math.tan(Math.PI / 6) * camera.position.length()),
      tilt: Math.atan2(up, across),
    };
  }

  /** 화면에 맞춰 그림의 크기를 정한다 */
  private fit(width: number, height: number): void {
    this.renderer.setSize(width, height);
    const { width: w, height: h } = this.renderer.domElement;
    this.picture.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  /** 셰이더를 한꺼번에 번역해 둔다. 그리면서 하나씩 기다리면 첫 화면이 1초 가까이 멈춘다. */
  private async prepare(): Promise<void> {
    const { renderer, camera, picture, bloomPass } = this;
    const quad = new THREE.PlaneGeometry(2, 2);
    const stage = (materials: THREE.Material[]) =>
      new THREE.Scene().add(...materials.map((material) => new THREE.Mesh(quad, material)));
    bloomPass.basic.map = picture.texture;

    // 같은 셰이더도 중간 화면에 그릴 때와 마지막 화면에 그릴 때 다르게 번역된다
    renderer.setRenderTarget(picture);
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
    // 첫 화면에는 끊길 그림이 없으니 바로 그린다
    if (this.first) return;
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

    this.fit(width, height);

    // 화면에 맞게 카메라 거리 조절 (세로 모드일 때 더 멀리)
    this.updateCameraForViewport(width, height);
  };

  private updateCameraForViewport(width: number, height: number): void {
    const isMobile = width < 768;
    const isPortrait = height > width;

    // 좁고 긴 그림에서는 꼬리와 다리가 잘리지 않을 만큼 더 물러난다
    const wall = 190 * Math.max(1, (0.6 * height) / width);
    const home = this.poster ? wall : isPortrait ? 180 : 150;
    if (home !== this.home) this.camera.position.setLength(home);
    this.home = home;

    this.narrow = width <= 560;
    this.shift(width, height);

    if (isPortrait) {
      // 세로 모드: 카메라를 더 멀리 배치
      this.controls.minDistance = 150;
      this.controls.maxDistance = 250;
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

  private shift(width: number, height: number): void {
    const down = this.poster ? -0.2 : 0.17 * this.lift;
    this.camera.setViewOffset(width, height, 0, down * height, width, height);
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

    const real = this.clock.getDelta();
    const dt = Math.min(real, 0.1);
    const time = this.clock.elapsedTime;
    if (this.going) this.passed += real;
    // 이야기의 어디쯤인지. 바뀌는 중이 아니면 아직 아무 일도 없다
    const age = this.going > 0 ? this.passed : this.going < 0 ? rewound(this.passed) : 0;
    if (this.going < 0 && age > OPENED + 0.3) return; // 양의 세상에 가려져 있다
    if (this.going < 0 && age <= 0) this.going = 0;
    const dressed = smooth(STITCH, STITCH + 0.5, age);
    if (this.strain.feel(real) && this.density > 0.8) {
      this.density = Math.max(0.8, this.density * 0.8);
      this.renderer.setPixelRatio(this.density);
      this.onResize();
    }

    // Update controls
    const nearer = this.zoom * (1 - Math.exp(-dt * 12));
    this.zoom -= nearer;
    this.camera.position.multiplyScalar(Math.exp(nearer));
    if (this.going > 0) {
      // 재킷이 맞도록 옆모습이 보이는 처음 자리로 돌아온다
      const { position } = this.camera;
      const away = position.length();
      position.lerp(this.front.set(away, 0, 0), 1 - Math.exp(-dt * 5));
      position.setLength(away + (this.home - away) * (1 - Math.exp(-dt * 5)));
    }
    this.controls.update();
    this.updateHover(dt);

    // 계절과 기분은 서서히 바뀐다
    const { look, simulator } = this;
    const { cold, heat, sleepy } = look.feel;
    const ease = 1 - Math.exp(-dt * 4);
    const { season, feel } = simulator;
    const lift = Number(this.narrow && this.container.classList.contains("editing"));
    if (Math.abs(lift - this.lift) > 0.001) {
      this.lift += (lift - this.lift) * ease;
      this.shift(this.container.clientWidth, this.container.clientHeight);
    }
    for (let i = 0; i < 4; i++) season[i] += (Number(i === look.season) - season[i]) * ease;
    // 움직임을 줄인 환경에서는 떨지 않는다
    feel[0] += ((this.stillness.matches ? 0 : cold) - feel[0]) * ease;
    feel[1] += (heat - feel[1]) * ease;
    feel[2] += (sleepy - feel[2]) * ease;

    easeSigns(this.signs, look.feast, 1 - Math.exp(-dt * 2));
    simulator.signs = this.signs;
    this.dye(this.stillness.matches ? 1 : 1 - Math.exp(-dt * 6));

    // Update simulation
    simulator.tuck = smooth(TUCK, TUCKED, age);
    simulator.update(dt, time);

    // Update particles
    this.particles.update();
    const onWhite = this.paper === 0xffffff;
    const room = Math.tan(Math.PI / 6) * this.camera.position.length() * this.camera.aspect;
    const { taegeuk, lantern, flower } = this.signs;
    this.particles.dye(taegeuk, lantern, flower, time, !look.dark);
    this.particles.lead(this.signs.young, time, room);
    const sign = signOf(look.feast);
    // 해와 달, 계절은 재킷을 입는 동안 물러나 있는다
    const settled = dressed < 0.3;
    const orb =
      settled && (sign === "sun" || sign === "moon" || sign === "beam") ? sign : undefined;
    this.orb.update(orb, this.camera, dt, onWhite);

    // Render with post-processing
    this.backdrop();
    this.renderer.setRenderTarget(this.picture);
    this.renderer.render(this.scene, this.camera);
    this.bloomPass.render(this.renderer, this.picture, this.picture, dt, false);
    const flow = this.stillness.matches ? 0 : dt * simulator.pace;
    this.wear.update(
      simulator,
      flow,
      season,
      feel,
      this.signs,
      colorOf(look.color).scarf,
      COATS[look.color][1],
      COATS[look.color][2],
      onWhite,
      this.renderer.domElement.height,
      1 - dressed,
    );
    const weather = settled ? look.season : -1;
    this.air.render(this.renderer, this.camera, dt, flow, weather, onWhite, this.signs.grey);
  };

  setLook(look: Look, poster = false): void {
    this.look = look;
    if (poster !== this.poster) {
      this.poster = poster;
      this.updateCameraForViewport(this.container.clientWidth, this.container.clientHeight);
    }
  }

  private backdrop(): void {
    this.renderer.setClearColor(this.tint.copy(this.page).convertSRGBToLinear(), 1);
  }

  /** 고른 색으로 서서히 물들인다. 현충일에는 색이 빠진다. */
  private dye(ease: number): void {
    const [shade, middle, bright, hover] = COATS[this.look.color];
    const { color1, color2, color3, hoverColor } = this.particles.settings;
    // 흰 종이에서는 번짐 효과로 옅어지므로 더 짙은 회색을 쓴다
    const ink = this.look.dark ? 1 : 0.42;
    for (const [color, hex, grey] of [
      [color1, shade, 0.3],
      [color2, middle, 0.48],
      [color3, bright, 0.66],
    ] as const) {
      this.tint.set(hex).lerp(this.grey.setScalar(grey * ink), 0.88 * this.signs.grey);
      color.lerp(this.tint, ease);
    }
    hoverColor.lerp(this.tint.set(hover), ease);
    this.page.lerp(this.tint.set(this.paper).convertLinearToSRGB(), ease);
  }

  /** 지금 배경색 */
  get paper(): number {
    return COATS[this.look.color][this.look.dark ? 5 : 4];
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
      this.picture.dispose();
      this.bloomPass.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    });
  }
}
