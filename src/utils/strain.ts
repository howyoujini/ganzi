/** 화면이 계속 버거운지 센다. 멈춰 있던 탭은 세지 않는다. */
export class Strain {
  private slow = 0;
  private spent = 0;
  private before = Number.POSITIVE_INFINITY;

  /** 해상도를 한 단계 낮출 때가 되면 true */
  feel(dt: number): boolean {
    if (dt > 0.022 && dt < 0.1) {
      this.slow++;
      this.spent += dt;
    } else if (this.slow > 0) {
      this.spent *= Math.max(0, this.slow - 2) / this.slow;
      this.slow = Math.max(0, this.slow - 2);
    }
    if (this.slow < 60) return false;
    const now = this.spent / this.slow;
    this.slow = this.spent = 0;
    // 절전 모드처럼 낮춰도 빨라지지 않는 기기에서는 더 흐리게 하지 않는다
    const helps = now < this.before * 0.93;
    this.before = helps ? now : 0;
    return helps;
  }
}
