import { Triangle, Vector3 } from "three";
import { BODY, MARKS } from "./gallop";

const TAU = Math.PI * 2;
/** 단면 사이를 몇 토막으로 부드럽게 잇고, 둘레를 몇 각으로 두르는지 */
const STEPS = 3;
const SIDES = 10;
/** 면을 담은 표의 한 변. 칸이 면의 수보다 넉넉히 많아야 넓이를 고르게 따른다. */
const SIDE = 256;
/** 네 다리가 배 밑에 모이는 순간. 엎드리는 날에는 여기서 멈춘다 */
export const GATHERED = 0.55;

const read = (row: string) => row.split("|").map((part) => part.trim().split(" ").map(Number));
const TUBES = BODY.map((part) => part.trim().split("\n").map(read));
const PLACES = Object.entries(MARKS).map(([name, row]) => ({ name, row: read(row) }));

const spline = (a: number, b: number, c: number, d: number, t: number) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** 둘레의 각마다 옆으로, 위로 나간 정도 */
const ACROSS = Array.from({ length: SIDES }, (_, side) => Math.sin((side / SIDES) * TAU));
const ALONG = Array.from(
  { length: SIDES },
  (_, side) => 0.5 + 0.5 * Math.cos((side / SIDES) * TAU),
);

// 매 프레임 다시 쓰는 자리. 새로 만들면 쓰레기를 치우느라 프레임이 튄다
const waves = new Float64Array(11).fill(1);
const rings = new Float64Array(Math.max(...TUBES.map((tube) => tube.length)) * 6);
const section = new Float64Array(6);
const vertex = new Vector3();
const swing = (path: number[]) => {
  let sum = 0;
  for (let k = 0; k < path.length; k++) sum += path[k] * waves[k];
  return sum;
};

/** 점으로 달릴 말. 단면의 궤적에서 겉면을 만들고, 점을 뽑는 일은 position.frag가 한다. */
export class Horse {
  /** 지금 걸음의 어디쯤인지. 1이면 한 바퀴다 */
  beat = 0;
  /** 꼭짓점마다 지금 자리(xyz). 매 프레임 바뀐다. 끝에는 MARKS가 차례로 붙는다 */
  readonly places: Float32Array;
  /** 넓은 면일수록 여러 칸을 차지하는 표. 한 칸에 면 하나의 꼭짓점 번호 셋이 들어 있다. */
  readonly faces = new Float32Array(SIDE * SIDE * 4);
  readonly side = SIDE;
  private count = 0;

  constructor() {
    const corners: [number, number, number][] = [];
    for (const tube of TUBES) {
      const rings = (tube.length - 1) * STEPS;
      for (let ring = 0; ring < rings; ring++) {
        for (let side = 0; side < SIDES; side++) {
          const a = this.count + ring * SIDES + side;
          const b = this.count + ring * SIDES + ((side + 1) % SIDES);
          corners.push([a, b, a + SIDES], [b, b + SIDES, a + SIDES]);
        }
      }
      this.count += (rings + 1) * SIDES;
    }
    this.places = new Float32Array((this.count + PLACES.length) * 4);
    this.move(() => {});
    this.spread(corners);
  }

  private spread(corners: [number, number, number][]): void {
    const triangle = new Triangle();
    let total = 0;
    const reach = corners.map(([a, b, c]) => {
      this.read(a, triangle.a);
      this.read(b, triangle.b);
      this.read(c, triangle.c);
      total += triangle.getArea();
      return total;
    });
    let face = 0;
    for (let i = 0; i < SIDE * SIDE; i++) {
      const goal = ((i + 0.5) / (SIDE * SIDE)) * total;
      while (face < corners.length - 1 && reach[face] < goal) face++;
      this.faces.set(corners[face], i * 4);
    }
  }

  /** 지금 걸음에 맞춰 꼭짓점을 옮긴다. place로 자세를 더하고 월드 좌표로 바꾼다. */
  move(place: (vertex: Vector3) => void): void {
    const { places } = this;
    for (let turn = 1; turn <= 5; turn++) {
      waves[turn * 2 - 1] = Math.cos(this.beat * turn * TAU);
      waves[turn * 2] = Math.sin(this.beat * turn * TAU);
    }
    let i = 0;
    const put = (x: number, y: number, z: number) => {
      place(vertex.set(x, y, z));
      places[i] = vertex.x;
      places[i + 1] = vertex.y;
      places[i + 2] = vertex.z;
      i += 4;
    };

    for (const tube of TUBES) {
      // 단면마다 [거리, 폭, 한쪽 z, y, 맞은쪽 z, y]
      const last = tube.length - 1;
      for (let n = 0; n <= last; n++) {
        const [[x, wide], ...edges] = tube[n];
        rings[n * 6] = x;
        rings[n * 6 + 1] = wide;
        for (let k = 0; k < 4; k++) rings[n * 6 + 2 + k] = swing(edges[k]);
      }
      for (let step = 0; step <= last * STEPS; step++) {
        const n = Math.floor(step / STEPS);
        const [a, c, d] = [Math.max(0, n - 1), Math.min(last, n + 1), Math.min(last, n + 2)];
        for (let k = 0; k < 6; k++) {
          section[k] = spline(
            rings[a * 6 + k],
            rings[n * 6 + k],
            rings[c * 6 + k],
            rings[d * 6 + k],
            (step % STEPS) / STEPS,
          );
        }
        const [x, wide, z1, y1, z2, y2] = section;
        for (let side = 0; side < SIDES; side++) {
          const along = ALONG[side];
          put(x + ACROSS[side] * wide, y2 + (y1 - y2) * along, z2 + (z1 - z2) * along);
        }
      }
    }
    for (const { row } of PLACES) put(row[0][0], swing(row[2]), swing(row[1]));
  }

  private read(index: number, target: Vector3): Vector3 {
    return target.fromArray(this.places, index * 4);
  }

  /** 몸통의 앞쪽 절반(1)이나 뒤쪽 절반(0)의 한가운데 */
  trunk(half: number, target: Vector3): Vector3 {
    const size = ((TUBES[0].length - 1) * STEPS * SIDES) / 2;
    target.set(0, 0, 0);
    for (let i = 0; i < size; i++) target.add(this.read(half * size + i, vertex));
    return target.divideScalar(size);
  }

  /** 목과 머리의 지금 자리를 채운다 */
  follow(places: Record<string, { value: unknown }>): void {
    PLACES.forEach(({ name }, i) => {
      this.read(this.count + i, places[name].value as Vector3);
    });
  }
}
