import { feastOn } from "../feasts";
import { isSameDay, type Look, type Pins, SEASONS } from "../look";
import { now } from "../utils/now";
import {
  ANIMALS,
  type AnimalId,
  animalOf,
  COLORS,
  type ColorId,
  colorOf,
  zodiacOf,
} from "../zodiac";
import "./zodiac.css";

const THEMES = [
  ["auto", "자동"],
  ["light", "밝게"],
  ["dark", "어둡게"],
] as const;
const icon = (path: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

/** 날짜, 띠, 색, 밝기를 따로따로 고르는 칩. 고른 값만 알리고 스스로 기억하지 않는다. */
export class ZodiacPicker {
  private bar = document.createElement("div");
  private button = document.createElement("button");
  private panel = document.createElement("form");
  private look: Look | null = null;
  private pins: Pins = {};
  private shownKey = "";
  /** 캘린더에 펼친 달의 1일 */
  private month = new Date();

  constructor(
    container: HTMLElement,
    private onPick: (pins: Pins) => void,
  ) {
    const { bar, button, panel } = this;
    const today = document.createElement("button");
    today.type = "button";
    today.textContent = "Today";
    today.addEventListener("click", () => {
      this.pick({ date: undefined });
      // 이미 오늘이어도, 다른 달을 넘겨 보던 캘린더는 이번 달로 돌아온다
      this.openMonth(now());
    });
    bar.className = "zodiac-bar";
    bar.append(button, today);
    button.type = "button";
    button.className = "zodiac-open";
    button.innerHTML = `<span class="zodiac-dot"></span><span></span>${icon("m6 9 6 6 6-6")}`;
    panel.className = "zodiac";
    panel.id = "zodiac";
    panel.popover = "auto";
    button.setAttribute("popovertarget", panel.id);
    panel.innerHTML = `
      <div class="zodiac-month">
        <select name="year" aria-label="연도"></select>
        <span aria-live="polite"></span>
        <button type="button" name="previous" aria-label="이전 달">${icon("m15 18-6-6 6-6")}</button>
        <button type="button" name="next" aria-label="다음 달">${icon("m9 18 6-6-6-6")}</button>
      </div>
      <div class="zodiac-week" aria-hidden="true">${[..."일월화수목금토"].map((day) => `<span>${day}</span>`).join("")}</div>
      <div class="zodiac-days" role="group" aria-label="날짜"></div>
      <fieldset class="zodiac-animals">
        <legend>띠</legend>
        ${ANIMALS.map(
          ({ id, name, ready }) =>
            `<label${ready ? "" : ' title="준비 중"'}><input type="radio" name="animal" value="${id}"${ready ? "" : " disabled"}>${name}</label>`,
        ).join("")}
      </fieldset>
      <fieldset class="zodiac-colors">
        <legend>색</legend>
        ${COLORS.map(
          ({ id, name, swatch }) =>
            `<label title="${name}"><input type="radio" name="color" value="${id}" aria-label="${name}"><span class="zodiac-dot" style="--c: ${swatch}"></span></label>`,
        ).join("")}
      </fieldset>
      <fieldset class="zodiac-themes">
        <legend>밝기</legend>
        ${THEMES.map(([id, name]) => `<label><input type="radio" name="theme" value="${id}">${name}</label>`).join("")}
      </fieldset>
      <p aria-live="polite"></p>`;
    this.listen();
    container.append(bar, panel);
  }

  private find<T extends HTMLElement>(selector: string): T {
    return this.panel.querySelector(selector) as T;
  }

  private pick(change: Pins): void {
    this.onPick({ ...this.pins, ...change });
  }

  private listen(): void {
    const { panel } = this;
    panel.addEventListener("submit", (e) => e.preventDefault());
    panel.addEventListener("beforetoggle", (e) => {
      if ((e as ToggleEvent).newState === "open" && this.look) this.openMonth(this.look.date);
    });
    panel.addEventListener("change", (e) => {
      const { name, value } = e.target as HTMLInputElement;
      if (name === "animal") this.pick({ animal: value as AnimalId });
      if (name === "color") this.pick({ color: value as ColorId });
      if (name === "theme") {
        this.pick({ theme: value === "auto" ? undefined : (value as Pins["theme"]) });
      }
      if (name === "year" && this.look) {
        // 같은 달 같은 날로 옮긴다. 2월 29일이 없는 해에는 28일이 된다
        const date = new Date(this.look.date);
        const month = date.getMonth();
        date.setFullYear(Number(value));
        if (date.getMonth() !== month) date.setDate(0);
        this.pick({ date });
      }
    });
    panel.addEventListener("click", (e) => {
      const button = (e.target as HTMLElement).closest("button");
      if (!button) return;
      const month = this.month;
      if (button.name === "previous" || button.name === "next") {
        const step = button.name === "next" ? 1 : -1;
        this.openMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
      } else if (button.name === "day") {
        this.pick({ date: new Date(month.getFullYear(), month.getMonth(), Number(button.value)) });
      }
    });
    this.find(".zodiac-days").addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      const from = Number((e.target as HTMLButtonElement).value);
      if (!step || !from) return;
      e.preventDefault();
      this.panel.querySelector<HTMLElement>(`[name="day"][value="${from + step}"]`)?.focus();
    });
  }

  private openMonth(date: Date): void {
    this.month = new Date(date.getFullYear(), date.getMonth(), 1);
    this.drawMonth();
  }

  private drawMonth(): void {
    if (!this.look) return;
    const month = this.month;
    const look = this.look;
    const year = month.getFullYear();

    // 펼친 해가 든 열두 해. 아직 그림이 없는 띠는 고를 수 없다
    const first = year - ((((year - 4) % 12) + 12) % 12);
    this.find("select").innerHTML = Array.from({ length: 12 }, (_, i) => {
      const { animal } = zodiacOf(first + i);
      return `<option value="${first + i}"${animal.ready ? "" : " disabled"}${first + i === year ? " selected" : ""}>${first + i} ${animal.name}</option>`;
    }).join("");
    this.find(".zodiac-month span").textContent = `${month.getMonth() + 1}월`;
    for (const [name, step] of [
      ["previous", -1],
      ["next", 1],
    ] as const) {
      const there = new Date(year, month.getMonth() + step, 1).getFullYear();
      this.find<HTMLButtonElement>(`[name="${name}"]`).disabled = !zodiacOf(there).animal.ready;
    }

    const today = now();
    const count = new Date(year, month.getMonth() + 1, 0).getDate();
    const chosen = Array.from({ length: count }, (_, i) =>
      isSameDay(new Date(year, month.getMonth(), i + 1), look.date),
    );
    const reachable = Math.max(0, chosen.indexOf(true));
    const days = this.find(".zodiac-days");
    const focused = days.contains(document.activeElement)
      ? (document.activeElement as HTMLButtonElement).value
      : null;
    days.style.setProperty("--first", String(month.getDay() + 1));
    days.innerHTML = chosen
      .map((pressed, i) => {
        const date = new Date(year, month.getMonth(), i + 1);
        const current = isSameDay(date, today);
        const feast = feastOn(date)?.name;
        return `<button type="button" name="day" value="${i + 1}" tabindex="${i === reachable ? 0 : -1}" aria-pressed="${pressed}"${current ? ' aria-current="date"' : ""}${feast ? ` data-feast title="${feast}"` : ""} aria-label="${month.getMonth() + 1}월 ${i + 1}일${feast ? `, ${feast}` : ""}">${i + 1}</button>`;
      })
      .join("");
    if (focused) days.querySelector<HTMLElement>(`[value="${focused}"]`)?.focus();
  }

  /** 매 프레임 불러도 된다. 달라진 것이 있을 때만 다시 그린다. */
  show(look: Look, pins: Pins): void {
    this.pins = pins;
    const key = [look.date.toDateString(), look.animal, look.color, look.dark, pins.theme].join();
    if (key === this.shownKey) return;
    this.shownKey = key;
    const previous = this.look;
    this.look = look;

    const { era } = zodiacOf(look.date.getFullYear());
    const { swatch, thread, name: colorName } = colorOf(look.color);
    const name = `${colorName} ${animalOf(look.animal).name}`;
    const [dot, label] = this.button.querySelectorAll("span");
    dot.style.setProperty("--c", swatch);
    label.textContent = name;
    this.button.setAttribute("aria-label", `${name}, 날짜와 띠, 색, 밝기 고르기`);
    // 칩과 캘린더도 그림과 같은 재료로 만든다. 말은 가는 선의 종이, 양은 실로 꿰맨 천
    for (const part of [this.bar, this.panel]) {
      part.dataset.theme = look.dark ? "dark" : "light";
      part.dataset.animal = look.animal;
      part.style.setProperty("--thread", thread);
    }

    this.find("p").textContent = [era, SEASONS[look.season], look.feast?.name]
      .filter(Boolean)
      .join(", ");
    const { elements } = this.panel;
    (elements.namedItem("animal") as RadioNodeList).value = look.animal;
    (elements.namedItem("color") as RadioNodeList).value = look.color;
    (elements.namedItem("theme") as RadioNodeList).value = pins.theme ?? "auto";
    if (!previous || !isSameDay(previous.date, look.date)) this.openMonth(look.date);

    // 띠가 바뀌는 장면은 가리지 않는다
    if (previous && previous.animal !== look.animal && this.panel.matches(":popover-open")) {
      this.panel.hidePopover();
    }
  }
}
