import * as THREE from "three";
import orbFrag from "../shaders/orb.frag";
import orbVert from "../shaders/orb.vert";

const raw = (hex: number) => new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace);
/** 짙은 쪽, 밝은 쪽, 반지름, 말의 한가운데에서 잰 높이. 위쪽 시각 글자에 닿지 않는 크기다 */
const SUN = { deep: raw(0xffa25e), light: raw(0xffdf9e), radius: 72, height: -30 };
/** 하늘에서 말에게 내려오는 빛 한 줄기 */
const BEAM = { deep: raw(0xffbe5c), light: raw(0xffe3a0), radius: 76, height: 12 };
const MOON = { deep: raw(0xf6cf8c), light: raw(0xfff3d2), radius: 65, height: -20 };

const KINDS = { sun: SUN, moon: MOON, beam: BEAM };
export type OrbKind = keyof typeof KINDS;

/** 말 뒤에 하나만 뜨는 큰 해나 달, 빛줄기. */
export class Orb {
  /** 어두운 배경에서는 말과 함께 그려 빛이 번지고, 흰 종이에는 다 그린 뒤 곱해서 물들인다 */
  readonly glowing: THREE.Mesh;
  readonly printed: THREE.Mesh;
  private uniforms = {
    uDeep: { value: SUN.deep },
    uLight: { value: SUN.light },
    uAmount: { value: 0 },
    uKind: { value: 0 },
  };
  private amount = 0;
  private kind: OrbKind = "sun";
  private side = new THREE.Vector3();

  constructor() {
    const plane = new THREE.PlaneGeometry(1, 1);
    const make = (onWhite: boolean) => {
      const material = new THREE.ShaderMaterial({
        uniforms: { ...this.uniforms, uOnWhite: { value: Number(onWhite) } },
        vertexShader: orbVert,
        fragmentShader: orbFrag,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      if (onWhite) {
        material.blending = THREE.CustomBlending;
        material.blendSrc = THREE.ZeroFactor;
        material.blendDst = THREE.SrcColorFactor;
      }
      const mesh = new THREE.Mesh(plane, material);
      mesh.renderOrder = -1;
      mesh.frustumCulled = false;
      return mesh;
    };
    this.glowing = make(false);
    this.printed = make(true);
  }

  update(kind: OrbKind | undefined, camera: THREE.Camera, dt: number, onWhite: boolean): void {
    if (kind && this.amount < 0.01) this.kind = kind;
    const goal = Number(kind === this.kind);
    this.amount += (goal - this.amount) * (1 - Math.exp(-dt * (goal ? 1.3 : 5)));
    const { deep, light, radius, height } = KINDS[this.kind];
    this.uniforms.uDeep.value = deep;
    this.uniforms.uLight.value = light;
    this.uniforms.uAmount.value = Math.min(1, this.amount * 1.6);
    this.uniforms.uKind.value = Object.keys(KINDS).indexOf(this.kind);

    const shown = this.amount > 0.01;
    this.glowing.visible = shown && !onWhite;
    this.printed.visible = shown && onWhite;
    // 카메라를 마주 보며 말 뒤에서 천천히 떠오른다
    this.side.copy(camera.position).setY(0).normalize();
    for (const mesh of [this.glowing, this.printed]) {
      mesh.position.copy(this.side).multiplyScalar(-90);
      // 해와 달은 떠오르고, 빛줄기는 그 자리에서 밝아진다
      mesh.position.y = height - (this.kind === "beam" ? 0 : 1 - this.amount) * 46;
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(radius * 4);
    }
  }

  hide(): void {
    this.glowing.visible = false;
  }

  dispose(): void {
    this.glowing.geometry.dispose();
    for (const mesh of [this.glowing, this.printed]) (mesh.material as THREE.Material).dispose();
  }
}
