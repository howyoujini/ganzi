import { BLENDS } from "../blends";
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
  hoursOf,
  nextYear,
  zodiacOf,
} from "../zodiac";
import { face } from "./faces";
import "./zodiac.css";

const THEMES = [
  ["auto", "자동"],
  ["light", "밝게"],
  ["dark", "어둡게"],
] as const;
/** 좁은 화면에서는 한 번에 하나만 보여 준다 */
const TABS = [
  ["date", "날짜"],
  ["kind", "띠"],
  ["tone", "색과 밝기"],
] as const;
/** 손을 멈추고 이만큼(ms) 지나면 버튼과 커서도 사라지고 포스터만 남는다 */
const IDLE = 3500;
const SLIDERS = "M21 5h-7M10 5H3M21 12h-9M8 12H3M21 19h-5M12 19H3M14 3v4M8 10v4M16 17v4";
export const icon = (path: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

/** 날짜, 띠, 색, 밝기를 따로따로 고르는 창. 평소에는 아이콘 하나만 보인다. 고른 값만 알리고 스스로 기억하지 않는다. */
export class ZodiacPicker {
  private bar = document.createElement("div");
  private button = document.createElement("button");
  private today = document.createElement("button");
  private panel = document.createElement("form");
  private look: Look | null = null;
  private pins: Pins = {};
  private shownKey = "";
  /** 해설을 읽고 있는 띠. 그림이 없는 띠도 읽을 수 있다 */
  private reading: AnimalId = "horse";
  /** 캘린더에 펼친 달의 1일 */
  private month = new Date();

  constructor(
    private container: HTMLElement,
    private onPick: (pins: Pins) => void,
    onPoster: () => void,
  ) {
    const { bar, button, today, panel } = this;
    today.type = "button";
    today.className = "zodiac-today";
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
    button.innerHTML = icon(SLIDERS);
    panel.className = "zodiac";
    panel.id = "zodiac";
    panel.popover = "auto";
    panel.lang = "ko";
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
      <div class="zodiac-guide">
      <div class="zodiac-dial">
        <i class="zodiac-now"></i>
        <fieldset class="zodiac-animals">
          <legend>띠</legend>
          ${ANIMALS.map(
            ({ id, name, ready }, i) =>
              `<label style="--i: ${i}" title="${name}"${ready ? " data-ready" : ""}><input type="radio" name="animal" value="${id}" aria-label="${name}${ready ? "" : ", 그림 준비 중"}">${face(id)}</label>`,
          ).join("")}
        </fieldset>
        <fieldset class="zodiac-colors">
          <legend>색</legend>
          ${COLORS.map(
            ({ id, name, swatch, element }) =>
              `<label data-color="${id}"><input type="radio" name="color" value="${id}" aria-label="${name}색, ${element}"><span class="zodiac-dot" style="--c: ${swatch}"></span><span aria-hidden="true">${element}</span></label>`,
          ).join("")}
        </fieldset>
      </div>
      <div class="zodiac-story" data-of="animal" aria-live="polite"></div>
      <div class="zodiac-story" data-of="color" aria-live="polite"></div>
      <div class="zodiac-story" data-of="blend" aria-live="polite"></div>
      </div>
      <fieldset class="zodiac-themes">
        <legend>밝기</legend>
        ${THEMES.map(([id, name]) => `<label><input type="radio" name="theme" value="${id}">${name}</label>`).join("")}
      </fieldset>
      <p aria-live="polite"></p>
      <div class="zodiac-foot">
      <fieldset class="zodiac-tabs">
        <legend>바꿀 것</legend>
        ${TABS.map(([id, name], i) => `<label><input type="radio" name="tab" value="${id}"${i ? "" : " checked"}>${name}</label>`).join("")}
      </fieldset>
      <button type="button" name="poster" aria-label="목표 포스터 만들기"><span>목표 </span>포스터<span> 만들기</span></button>
      </div>`;
    this.find("[name=poster]").addEventListener("click", () => {
      panel.hidePopover();
      onPoster();
    });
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
    const { container, panel } = this;
    let idle = 0;
    const rest = () => {
      container.classList.remove("awake");
      if (container.classList.contains("editing")) return;
      // 커서가 사라지면 그 자리에 남은 호버 빛과 시선도 함께 거둔다
      for (const canvas of container.querySelectorAll("canvas")) {
        canvas.dispatchEvent(new MouseEvent("mouseleave"));
        canvas.dispatchEvent(new PointerEvent("pointerleave"));
      }
    };
    const wake = () => {
      container.classList.add("awake");
      clearTimeout(idle);
      idle = window.setTimeout(rest, IDLE);
    };
    for (const type of ["pointermove", "pointerdown", "keydown"]) {
      window.addEventListener(type, wake, { passive: true });
    }
    wake();
    panel.addEventListener("submit", (e) => e.preventDefault());
    panel.addEventListener("beforetoggle", (e) => {
      const open = (e as ToggleEvent).newState === "open";
      // 고르는 동안에만 타임라인과 줄자, 밝기 단추가 함께 나온다
      container.classList.toggle("editing", open);
      if (open && this.look) {
        this.openMonth(this.look.date);
        this.read(this.look.animal);
      }
      wake();
    });
    panel.addEventListener("change", (e) => {
      const { name, value } = e.target as HTMLInputElement;
      if (name === "animal") this.read(value as AnimalId);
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
      } else if (button.name === "wear") {
        this.pick({ animal: this.reading });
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

  /** 시계판에서 고른 띠와 지금 색을 풀어 쓴다. */
  private read(id: AnimalId): void {
    if (!this.look) return;
    this.reading = id;
    (this.panel.elements.namedItem("animal") as RadioNodeList).value = id;
    const animal = animalOf(id);
    const color = colorOf(this.look.color);
    const state = id === this.look.animal ? "지금 그림" : "그림 준비 중";
    const year = nextYear(id, color.id, this.look.date.getFullYear());
    // 달라진 해설만 새로 써서, 화면 읽기 프로그램이 같은 말을 되풀이하지 않는다
    const tell = (of: string, html: string) => {
      const part = this.find(`[data-of="${of}"]`);
      if (part.dataset.html !== html) part.innerHTML = part.dataset.html = html;
    };
    tell(
      "animal",
      `<b>${animal.hanja}</b>
      <strong>${animal.name}, ${animal.meaning}</strong>
      ${animal.ready && id !== this.look.animal ? '<button type="button" name="wear">그림 바꾸기</button>' : `<small>${state}</small>`}
      <span><small>${hoursOf(id)}</small> ${animal.story}</span>`,
    );
    tell(
      "color",
      `<b><i class="zodiac-dot" style="--c: ${color.swatch}"></i></b>
      <strong>${color.name}색, ${color.meaning}</strong>
      <span><small>${color.element}, ${color.where}</small> ${color.story}</span>`,
    );
    tell(
      "blend",
      `<b style="color: ${color.swatch}">${face(id)}</b>
      <strong>${color.name} ${animal.name}</strong>
      <span><small>60년에 한 번, ${year - 60}년과 ${year}년</small> ${BLENDS[id][color.id]}</span>`,
    );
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

  /** 자주 불러도 된다. 달라진 것이 있을 때만 다시 그린다. */
  show(look: Look, pins: Pins): void {
    this.pins = pins;
    const time = now();
    this.panel.style.setProperty("--now", String(time.getHours() + time.getMinutes() / 60));
    const current = isSameDay(look.date, now());
    const key = [
      current,
      look.date.toDateString(),
      look.animal,
      look.color,
      look.dark,
      pins.theme,
    ].join();
    if (key === this.shownKey) return;
    this.shownKey = key;
    const previous = this.look;
    this.look = look;

    const { era, meaning } = zodiacOf(look.date.getFullYear());
    const { thread, name: colorName } = colorOf(look.color);
    const name = `${colorName} ${animalOf(look.animal).name}`;
    this.button.setAttribute("aria-label", `${name}, 날짜와 띠, 색, 밝기 바꾸기`);
    // 다른 날을 볼 때만 Today가 나타나고 날짜가 흐려진다
    this.today.hidden = current;
    this.container.classList.toggle("elsewhere", !current);

    // 버튼과 캘린더도 그림과 같은 재료로 만든다. 말은 가는 선의 종이, 양은 실로 꿰맨 천
    for (const part of [this.bar, this.panel]) {
      part.dataset.theme = look.dark ? "dark" : "light";
      part.dataset.animal = look.animal;
      part.style.setProperty("--thread", thread);
    }

    this.find("p").innerHTML =
      `<b>${[`${look.date.getFullYear()} ${era}`, SEASONS[look.season], look.feast?.name].filter(Boolean).join(", ")}</b>${meaning}`;
    const { elements } = this.panel;
    (elements.namedItem("color") as RadioNodeList).value = look.color;
    (elements.namedItem("theme") as RadioNodeList).value = pins.theme ?? "auto";
    if (!previous || !isSameDay(previous.date, look.date)) this.openMonth(look.date);

    this.read(previous?.animal === look.animal ? this.reading : look.animal);

    // 띠가 바뀌는 장면은 가리지 않는다
    if (previous && previous.animal !== look.animal && this.panel.matches(":popover-open")) {
      this.panel.hidePopover();
    }
  }
}
