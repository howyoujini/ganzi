import * as THREE from "three";

/** 면을 담은 표의 한 변. 칸이 면의 수보다 넉넉히 많아야 넓이를 고르게 따른다. */
const SIDE = 256;

/** 움직이는 모델의 겉면에서 점을 뽑을 재료를 만든다. 뽑는 일은 position.frag가 한다. */
export class MeshSampler {
  /** 꼭짓점마다 지금 자리(xyz). 매 프레임 바뀐다. */
  readonly places: Float32Array;
  /** 넓은 면일수록 여러 칸을 차지하는 표. 한 칸에 면 하나의 꼭짓점 번호 셋이 들어 있다. */
  readonly faces: Float32Array;
  readonly side = SIDE;

  private base: THREE.BufferAttribute;
  private morphs: THREE.BufferAttribute[];

  constructor(private mesh: THREE.Mesh) {
    const { geometry } = mesh;
    this.base = geometry.getAttribute("position") as THREE.BufferAttribute;
    if (!this.base) throw new Error("Geometry must have position attribute");
    this.morphs = (geometry.morphAttributes.position ?? []) as THREE.BufferAttribute[];
    this.places = new Float32Array(this.base.count * 4);
    this.faces = this.spreadFaces(geometry.index);
  }

  private spreadFaces(index: THREE.BufferAttribute | null): Float32Array {
    const { base } = this;
    const count = (index?.count ?? base.count) / 3;
    const corner = (face: number, n: number) => index?.getX(face * 3 + n) ?? face * 3 + n;
    const triangle = new THREE.Triangle();
    let total = 0;
    const reach = Array.from({ length: count }, (_, face) => {
      triangle.setFromAttributeAndIndices(base, corner(face, 0), corner(face, 1), corner(face, 2));
      total += triangle.getArea();
      return total;
    });

    const faces = new Float32Array(SIDE * SIDE * 4);
    let face = 0;
    for (let i = 0; i < SIDE * SIDE; i++) {
      const goal = ((i + 0.5) / (SIDE * SIDE)) * total;
      while (face < count - 1 && reach[face] < goal) face++;
      faces.set([corner(face, 0), corner(face, 1), corner(face, 2)], i * 4);
    }
    return faces;
  }

  /**
   * 모델의 꼭짓점을 지금 동작에 맞춰 옮긴다.
   * place로 자세를 더하고 월드 좌표로 바꾼다.
   */
  morph(place: (vertex: THREE.Vector3) => void): void {
    const { base, places } = this;
    const influences = this.mesh.morphTargetInfluences ?? [];
    const vertex = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (let i = 0; i < base.count; i++) {
      vertex.fromBufferAttribute(base, i);
      this.morphs.forEach((morph, n) => {
        if (influences[n]) {
          vertex.addScaledVector(offset.fromBufferAttribute(morph, i), influences[n]);
        }
      });
      place(vertex);
      vertex.toArray(places, i * 4);
    }
  }

  /** 방금 옮긴 꼭짓점 하나의 자리 */
  vertexAt(index: number, target: THREE.Vector3): THREE.Vector3 {
    return target.fromArray(this.places, index * 4);
  }
}
