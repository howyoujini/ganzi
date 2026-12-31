import * as THREE from "three";
import particlesFrag from "../shaders/particles.frag";

import particlesVert from "../shaders/particles.vert";
import type { Simulator } from "./Simulator";

export interface ParticlesSettings {
  color1: THREE.Color;
  color2: THREE.Color;
  color3: THREE.Color;
  hoverColor: THREE.Color;
  pointSize: number;
}

export class Particles {
  public mesh: THREE.Points;
  /** 어미와 같은 점을 덜 뽑아 작게 그린 망아지 */
  public foal: THREE.Points;
  public settings: ParticlesSettings;

  private material: THREE.ShaderMaterial;
  private simulator: Simulator;

  constructor(simulator: Simulator) {
    this.simulator = simulator;

    this.settings = {
      color1: new THREE.Color(0x8b160e), // Dark red
      color2: new THREE.Color(0xee2311), // Mid red
      color3: new THREE.Color(0xff245b), // Bright orange-red
      hoverColor: new THREE.Color(0xffdd44), // Golden yellow on hover
      pointSize: 1.6,
    };

    // Create geometry with UV coordinates for texture lookup
    const geometry = this.createGeometry(simulator.textureSize);

    // Create material
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        texturePosition: { value: simulator.positionTexture },
        color1: { value: this.settings.color1 },
        color2: { value: this.settings.color2 },
        color3: { value: this.settings.color3 },
        hoverColor: { value: this.settings.hoverColor },
        pointSize: { value: this.settings.pointSize },
        mousePosition: { value: new THREE.Vector3() },
        mouseStrength: { value: 0 },
        uDye: { value: new THREE.Vector3() },
        uTime: { value: 0 },
        uOnWhite: { value: 0 },
      },
      vertexShader: particlesVert,
      fragmentShader: particlesFrag,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      depthTest: true,
    });

    this.mesh = new THREE.Points(geometry, this.material);
    this.mesh.frustumCulled = false;

    const less = new THREE.BufferGeometry();
    less.setAttribute("position", geometry.getAttribute("position"));
    less.setDrawRange(0, Math.floor(simulator.textureSize ** 2 / 2));
    const small = this.material.clone();
    small.uniforms = { ...this.material.uniforms, pointSize: { value: 1.05 } };
    this.foal = new THREE.Points(less, small);
    this.foal.frustumCulled = false;
    this.foal.visible = false;
  }

  private createGeometry(size: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(size * size * 3);

    // Each vertex position is actually UV coordinates for texture lookup
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const index = (i * size + j) * 3;
        positions[index + 0] = (j + 0.5) / size; // u
        positions[index + 1] = (i + 0.5) / size; // v
        positions[index + 2] = 0;
      }
    }

    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    return geometry;
  }

  update(): void {
    // Update texture from simulator
    this.material.uniforms.texturePosition.value = this.simulator.positionTexture;
    this.material.uniforms.color1.value = this.settings.color1;
    this.material.uniforms.color2.value = this.settings.color2;
    this.material.uniforms.color3.value = this.settings.color3;
    this.material.uniforms.hoverColor.value = this.settings.hoverColor;
    this.material.uniforms.pointSize.value = this.settings.pointSize;
  }

  /** 태극, 등불, 무궁화 빛으로 물든 정도 */
  dye(taegeuk: number, lantern: number, flower: number, time: number, onWhite: boolean): void {
    this.material.uniforms.uDye.value.set(taegeuk, lantern, flower);
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uOnWhite.value = Number(onWhite);
  }

  setMousePosition(x: number, y: number, z: number, strength: number): void {
    this.material.uniforms.mousePosition.value.set(x, y, z);
    this.material.uniforms.mouseStrength.value = strength;
  }

  /** 망아지는 어미보다 앞서 통통 뛰어간다. room은 가운데에서 화면 끝까지의 거리로, 좁으면 어미 배 밑에서 뛴다. */
  lead(amount: number, time: number, room: number): void {
    const { foal } = this;
    foal.visible = amount > 0.01;
    const narrow = room < 104;
    const size = (narrow ? 0.32 : 0.5) * amount;
    foal.scale.set(size, size * 1.04, size * 0.9);
    const bounce = Math.abs(Math.sin(time * 5)) * 3.5 * amount;
    const ahead = narrow ? 2 : Math.min(86, room - 34);
    foal.position.set(
      narrow ? 34 : 24,
      -55 * (1 - size * 1.04) + bounce,
      Math.sin(time * 0.9) * 4 - ahead,
    );
  }

  dispose(): void {
    this.foal.geometry.dispose();
    (this.foal.material as THREE.Material).dispose();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
