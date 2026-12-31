const COLUMNS = 96;
const ROWS = 60;

/** 손길이 지나간 방향과 온기를 기억했다가 천천히 잊는 격자. */
export class Comb {
  readonly columns = COLUMNS;
  readonly rows = ROWS;
  readonly data = new Float32Array(COLUMNS * ROWS * 4);
  /** 남은 손길이 있는지. 없으면 계산도 전송도 쉰다 */
  touched = false;

  /** 화면 비율 좌표(0~1, y는 위쪽이 1)로 from에서 to까지 빗는다. */
  stroke(from: [number, number], to: [number, number], aspect: number): void {
    const dx = (to[0] - from[0]) * aspect;
    const dy = to[1] - from[1];
    const length = Math.hypot(dx, dy);
    if (length < 0.0005) return;
    this.touched = true;
    const radius = 0.085 * Math.min(1, aspect) + 0.02;

    for (let row = 0; row < ROWS; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const x = ((column + 0.5) / COLUMNS - from[0]) * aspect;
        const y = (row + 0.5) / ROWS - from[1];
        const t = Math.min(1, Math.max(0, (x * dx + y * dy) / (length * length)));
        const near = Math.exp(-(((x - dx * t) ** 2 + (y - dy * t) ** 2) / (radius * radius)));
        if (near < 0.02) continue;
        const force = near * Math.min(1, length * 14);
        const i = (row * COLUMNS + column) * 4;
        this.data[i] += (dx / length - this.data[i]) * force;
        this.data[i + 1] += (dy / length - this.data[i + 1]) * force;
        this.data[i + 2] = Math.min(1, this.data[i + 2] + force * 0.5);
      }
    }
  }

  relax(dt: number): void {
    if (!this.touched) return;
    let most = 0;
    const nap = Math.exp(-dt / 2.4);
    const heat = Math.exp(-dt / 1.1);
    for (let i = 0; i < this.data.length; i += 4) {
      this.data[i] *= nap;
      this.data[i + 1] *= nap;
      this.data[i + 2] *= heat;
      most = Math.max(most, Math.abs(this.data[i]), Math.abs(this.data[i + 1]), this.data[i + 2]);
    }
    if (most > 0.002) return;
    this.data.fill(0);
    this.touched = false;
  }
}
