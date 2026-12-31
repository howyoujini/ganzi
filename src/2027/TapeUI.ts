import { type Feast, isStill } from "../feasts";
import { now } from "../utils/now";
import "./tape.css";

const DAY = 86_400_000;
const pad = (n: number) => n.toString().padStart(2, "0");

/** 2027의 시계 틀: 라벨(그림이 가리키는 날), 단추(낮과 밤), 줄자(언제나 지금 시각). */
export class TapeUI {
  private root = document.createElement("div");
  private label: HTMLElement;
  private button: HTMLElement;
  private timeText: HTMLElement;
  private count: HTMLElement;
  private days: HTMLElement[] = [];

  private shownDay = "";
  private today = "";

  constructor(container: HTMLElement, onNightToggle: () => void) {
    this.root.className = "y27";
    this.root.innerHTML = `
      <div class="y27-time"></div>
      <div class="y27-label"><b></b><span></span><small>양 100%</small></div>
      <button class="y27-button tool" type="button" aria-label="밤으로 바꾸기" aria-pressed="false">
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="7" cy="7" r="2.6"/><circle cx="15" cy="7" r="2.6"/>
          <circle cx="7" cy="15" r="2.6"/><circle cx="15" cy="15" r="2.6"/>
          <path d="M7 7L15 15M15 7L7 15"/>
        </svg>
      </button>
      <div class="y27-tape tool" aria-hidden="true"></div>
      <div class="y27-pin tool"></div>
      <div class="y27-count tool" aria-hidden="true"></div>`;
    const find = (name: string) => this.root.querySelector(`.y27-${name}`) as HTMLElement;
    this.label = find("label");
    this.button = find("button");
    const tape = find("tape");
    this.timeText = find("time");
    this.count = find("count");

    for (let i = 0; i < 13; i++) {
      const day = document.createElement("div");
      day.className = "y27-day";
      day.innerHTML = `<b></b>${[6, 12, 18]
        .map((hour) => `<i style="left: ${(hour / 24) * 100}%">${hour}</i>`)
        .join("")}`;
      tape.append(day);
      this.days.push(day);
    }
    container.append(this.root);

    this.button.addEventListener("click", onNightToggle);
  }

  setThread(color: string): void {
    this.root.style.setProperty("--thread", color);
  }

  fadeOut(): void {
    this.root.inert = true;
    const fade = this.root.animate({ opacity: [1, 0] }, { duration: 500, fill: "forwards" });
    fade.onfinish = () => this.root.remove();
  }

  setNight(night: boolean): void {
    this.button.setAttribute("aria-pressed", String(night));
  }

  /** 공휴일 이름은 라벨의 소재 자리에 수놓는다 */
  update(date: Date, feast?: Feast): void {
    if (date.toDateString() !== this.shownDay) {
      this.shownDay = date.toDateString();
      const [year, day, note] = this.label.querySelectorAll("b, span, small");
      note.textContent = feast?.name ?? "양 100%";
      note.toggleAttribute("data-feast", Boolean(feast));
      year.textContent = String(date.getFullYear());
      const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
      day.textContent = `${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${weekday}`;
    }

    const time = now();
    const midnight = new Date(time.getFullYear(), time.getMonth(), time.getDate());
    const passed = (time.getTime() - midnight.getTime()) / DAY;
    this.days.forEach((day, i) => {
      day.style.transform = `translateX(${(i - 6 - passed) * 100}%)`;
    });
    if (midnight.toDateString() !== this.today) {
      this.today = midnight.toDateString();
      this.writeDays(midnight);
    }

    const clock = `${pad(time.getHours())}:${pad(time.getMinutes())}`;
    if (this.timeText.textContent !== clock) this.timeText.textContent = clock;
    const count = isStill(feast) ? "" : `이번 분 ${time.getSeconds() + 1}번째 양`;
    if (this.count.textContent !== count) this.count.textContent = count;
  }

  private writeDays(today: Date): void {
    this.days.forEach((element, i) => {
      const day = new Date(today);
      day.setDate(day.getDate() + i - 6);
      const text = element.querySelector("b");
      if (text) text.textContent = `${day.getMonth() + 1}.${day.getDate()}`;
      element.toggleAttribute("data-first", day.getDate() === 1);
    });
  }
}
