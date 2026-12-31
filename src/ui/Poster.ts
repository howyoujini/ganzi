import { paletteAt } from "../2027/palette";
import type { Look } from "../look";
import { icon } from "./ZodiacPicker";

/** 그림을 그리는 크기. 저장하면 두 배가 된다 */
const SIZES = {
  tall: ["9:16", 540, 960],
  wall: ["배경화면", 603, 1311], // 아이폰 프로의 1206×2622. 다른 아이폰도 비율이 거의 같다
  feed: ["4:5", 540, 675],
  wide: ["16:9", 960, 540],
} as const;
const SPANS = { year: "올해", month: "이번 달", day: "하루" } as const;
const KEY = "ganzi-goals";
/** 포스터에서 언제나 크게 읽히도록 세 개, 한 줄씩만 적는다 */
const GOALS = 3;
const LETTERS = 20;
const SANS = `"Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
const SERIF = `"Cormorant Garamond", Georgia, serif`;
/** 목표에만 쓰는 글꼴. 날짜와 공휴일은 화면의 시계와 같다. 말은 붓끝이 가늘게 빠지는 글자, 양은 획이 부드럽고 도톰한 바탕체 */
const TYPE = {
  horse: [`Diphylleia, "Apple SD Gothic Neo", "Malgun Gothic", serif`, 400],
  sheep: [`"Gowun Batang", "Apple SD Gothic Neo", "Malgun Gothic", serif`, 700],
} as const;

const radios = (name: string, options: [string, string][]) =>
  options
    .map(
      ([id, label], i) =>
        `<label><input type="radio" name="${name}" value="${id}"${i ? "" : " checked"}>${label}</label>`,
    )
    .join("");
const rgb = (color: number[]) => `rgb(${color.map((v) => Math.round(v * 255)).join()})`;
const pad = (n: number) => String(n).padStart(2, "0");

/** 지금 그림에 목표를 적어 이미지로 저장한다. 움직이는 화면을 포스터 크기로 줄여 보는 그대로 담는다. */
export class Poster {
  private form = document.createElement("form");
  /** 그림 위에 얹는 글자. 화면에서도, 저장할 때도 이 한 장을 쓴다 */
  private words = document.createElement("canvas");
  private look: Look | null = null;
  private shownKey = "";

  constructor(private container: HTMLElement) {
    const { form, words } = this;
    words.className = "poster-words";
    form.className = "zodiac poster";
    form.setAttribute("aria-label", "목표 포스터");
    form.innerHTML = `
      <div class="poster-head">
        <span>목표 포스터</span>
        <button type="button" name="close" aria-label="닫기">${icon("M18 6 6 18M6 6l12 12")}</button>
      </div>
      ${Array.from(
        { length: GOALS },
        (_, i) =>
          `<label class="poster-goal"><input name="goal" maxlength="${LETTERS}" enterkeyhint="next" autocomplete="off" aria-label="${i + 1}번째 목표" placeholder="${i + 1}번째 목표"><output></output></label>`,
      ).join("")}
      <fieldset class="zodiac-themes"><legend>기간</legend>${radios("span", Object.entries(SPANS))}</fieldset>
      <fieldset class="zodiac-themes"><legend>크기</legend>${radios(
        "size",
        Object.entries(SIZES).map(([id, [name]]) => [id, name]),
      )}</fieldset>
      <label class="poster-letters">글자 크기<input type="range" name="letters" value="50"></label>
      <div class="poster-save">
        <button type="button" name="share">공유</button>
        <button type="submit">이미지 저장</button>
      </div>
      <p role="status"></p>`;
    this.remembered.forEach((goal, i) => {
      if (this.inputs[i]) this.inputs[i].value = goal;
    });

    form.addEventListener("input", () => {
      try {
        localStorage.setItem(KEY, this.inputs.map(({ value }) => value).join("\n"));
      } catch {} // 저장소를 막아 둔 브라우저에서는 기억하지 않을 뿐이다
      this.count();
      this.write();
    });
    // 엔터는 저장이 아니라 다음 줄로 간다. 한글을 조합하는 중의 엔터는 건드리지 않는다
    form.addEventListener("keydown", (e) => {
      const at = this.inputs.indexOf(e.target as HTMLInputElement);
      if (e.key !== "Enter" || at < 0) return;
      e.preventDefault();
      if (!e.isComposing) (this.inputs[at + 1] ?? this.inputs[at]).focus();
    });
    this.count();
    form.addEventListener("change", (e) => {
      if ((e.target as HTMLInputElement).name === "size") this.fit();
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.save();
    });
    this.button("close").addEventListener("click", () => this.close());
    this.button("share").addEventListener("click", () => this.share());
    this.button("share").hidden = !navigator.canShare?.({
      files: [new File([], "poster.png", { type: "image/png" })],
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.isOpen) this.close();
    });
    window.addEventListener("resize", () => this.isOpen && this.place());
  }

  get isOpen(): boolean {
    return this.form.isConnected;
  }
  private get inputs(): HTMLInputElement[] {
    return [...this.form.querySelectorAll<HTMLInputElement>("[name=goal]")];
  }
  private get remembered(): string[] {
    try {
      return (localStorage.getItem(KEY) ?? "").split("\n").map((goal) => goal.slice(0, LETTERS));
    } catch {
      return [];
    }
  }
  private count(): void {
    for (const input of this.inputs) {
      const output = input.nextElementSibling as HTMLOutputElement;
      output.value = `${Math.min(input.value.length, LETTERS)}/${LETTERS}`;
    }
  }
  private get size() {
    const { value } = this.form.elements.namedItem("size") as RadioNodeList;
    return SIZES[value as keyof typeof SIZES];
  }
  private button(name: string): HTMLButtonElement {
    return this.form.elements.namedItem(name) as HTMLButtonElement;
  }
  private say(text: string): void {
    (this.form.querySelector("p") as HTMLElement).textContent = text;
    if (this.isOpen) this.place(); // 창이 길어져도 그림을 가리지 않는다
  }

  open(): void {
    document.body.classList.add("composing");
    document.body.append(this.form);
    this.container.append(this.words);
    this.say("");
    this.fit();
    if (window.matchMedia("(pointer: fine)").matches) this.inputs[0].focus();
  }

  close(): void {
    document.body.classList.remove("composing");
    this.form.remove();
    this.words.remove();
    this.container.removeAttribute("style");
    window.dispatchEvent(new Event("resize"));
  }

  /** 그림을 포스터 크기로 다시 그리게 한다 */
  private fit(): void {
    const [, width, height] = this.size;
    // 화면의 점이 성긴 기기에서도 저장한 그림이 또렷하도록 크게 그려서 줄여 보인다
    const dense = 2 / Math.min(2, window.devicePixelRatio);
    this.container.style.width = `${width * dense}px`;
    this.container.style.height = `${height * dense}px`;
    this.words.width = width * 2;
    this.words.height = height * 2;
    this.place();
    this.write();
    window.dispatchEvent(new Event("resize"));
  }

  /** 편집 창을 비켜 남은 자리의 가운데에 놓는다 */
  private place(): void {
    const { offsetLeft, offsetTop, offsetWidth } = this.form;
    const { offsetWidth: width, offsetHeight: height, style } = this.container;
    const under = offsetWidth > window.innerWidth * 0.7;
    const [roomX, roomY] = under
      ? [window.innerWidth, offsetTop]
      : [offsetLeft, window.innerHeight];
    const scale = Math.min((roomX - 32) / width, (roomY - 32) / height);
    style.transform = `translate(${(roomX - width * scale) / 2}px, ${(roomY - height * scale) / 2}px) scale(${scale})`;
  }

  /** 매 프레임 불러도 된다. 달라진 것이 있을 때만 다시 쓴다. */
  show(look: Look): void {
    const { form } = this;
    this.look = look;
    const key = [look.date.toDateString(), look.animal, look.color, look.dark].join();
    if (!this.isOpen || key === this.shownKey) return;
    this.shownKey = key;
    form.dataset.theme = document.body.dataset.theme = look.dark ? "dark" : "light";
    form.dataset.animal = look.animal;
    this.write();
  }

  // --- 글자 -----------------------------------------------------------------

  private get title(): string {
    const date = this.look?.date ?? new Date();
    const [month, day] = [date.getMonth() + 1, date.getDate()];
    const { value } = this.form.elements.namedItem("span") as RadioNodeList;
    if (value === "month") return `${month}월의 목표`;
    if (value === "day") return `${month}월 ${day}일의 목표`;
    return `${date.getFullYear()}년의 목표`;
  }

  /** 한글 글꼴은 쓰는 글자만큼만 조각으로 오므로, 없는 조각이 오면 다시 쓴다 */
  private font(css: string, text: string): string {
    if (!document.fonts.check(css, text)) {
      document.fonts.load(css, text).then(
        (faces) => faces.length && this.write(),
        () => {}, // 받지 못하면 기기의 글꼴로 쓴다
      );
    }
    return css;
  }

  private write(): void {
    const ctx = this.words.getContext("2d");
    const look = this.look;
    if (!ctx || !look) return;
    const [, width, height] = this.size;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    const { date } = look;
    const feast = look.feast?.name ?? "";
    const [family, weight] = TYPE[look.animal as keyof typeof TYPE];
    const type = (size: number, text: string) => this.font(`${weight} ${size}px ${family}`, text);
    let ink = look.dark ? "#f4eee8" : "#2a2a2a";
    // 배경화면에서는 휴대폰의 시계가 놓일 하늘을 비워 둔다. 양의 연도는 HillScene이 비운다
    const bare = height > width * 2;
    if (look.animal === "horse") {
      ctx.fillStyle = ink;
      const day = date.toLocaleDateString("en-US", { month: "short", day: "2-digit" });
      // 시계처럼 날짜 옆에 공휴일 이름을 작게 놓는다
      const small = `400 14px ${SANS}`;
      ctx.font = small;
      const aside = feast ? ctx.measureText(feast).width + 14 : 0;
      ctx.letterSpacing = "3px";
      ctx.font = this.font(`400 26px ${SERIF}`, day);
      const wide = ctx.measureText(day).width;
      if (!bare) ctx.fillText(day, (width - aside) / 2, height * 0.05 + 22);
      ctx.letterSpacing = "8px";
      ctx.font = this.font(`400 112px ${SERIF}`, "0");
      if (!bare) ctx.fillText(String(date.getFullYear()), width / 2 + 4, height * 0.05 + 122);
      ctx.letterSpacing = "0px";
      ctx.font = small;
      if (!bare) ctx.fillText(feast, (width + wide + 14) / 2, height * 0.05 + 19);
    } else {
      const { sky, horizon, woolDeep } = paletteAt(look.color, look.night, Number(look.moon));
      const behind = sky.map((v, i) => (v + horizon[i]) / 2);
      // 밝은 하늘에는 털의 가장 짙은 색을, 잘 읽힐 만큼 더 어둡게 눌러 쓴다
      const light = ([r, g, b]: number[]) => r * 0.3 + g * 0.6 + b * 0.1;
      const deep = Math.min(1, 0.13 / light(woolDeep));
      ink = light(behind) > 0.5 ? rgb(woolDeep.map((v) => v * deep)) : "#fff3e4";
      // 눈과 꽃잎이 글자에 엉기지 않게 하늘색을 옅게 두른다
      ctx.shadowColor = rgb(behind);
      ctx.shadowBlur = 16;
      ctx.fillStyle = ink;
      const weekday = date.toLocaleDateString("en-US", { weekday: "short" });
      const day = `${pad(date.getMonth() + 1)}.${pad(date.getDate())} ${weekday}`;
      const text = [day, feast].filter(Boolean).join("  ");
      ctx.font = `600 17px ${SANS}`;
      if (!bare) ctx.fillText(text, width / 2, height * 0.05 + 18);
    }

    const goals = this.inputs.map(({ value }) => value.trim().slice(0, LETTERS)).filter(Boolean);
    if (goals.length) {
      // 연도와 동물 사이 한가운데에 놓는다. 가장 큰 글자도 한 줄에 들어가고 연도와 동물을 가리지 않는다
      const text = goals.join("");
      ctx.font = type(100, text);
      const widest = Math.max(...goals.map((goal) => ctx.measureText(goal).width)) / 100;
      const most = Math.min(
        height * 0.08,
        (height * 0.28) / (goals.length * 1.45 + 1),
        (width * 0.9) / widest,
      );
      const least = Math.min(14, most);
      const letters = this.form.elements.namedItem("letters") as HTMLInputElement;
      const size = least + ((most - least) * letters.valueAsNumber) / 100;
      ctx.font = type(size, text);
      const step = size * 1.45;
      const top = height * 0.475 + size * (0.85 - 0.725 * (goals.length - 1));
      ctx.fillStyle = ink;
      goals.forEach((goal, i) => {
        ctx.fillText(goal, width / 2, top + i * step);
      });
      ctx.font = type(Math.max(14, size * 0.55), this.title);
      ctx.fillText(this.title, width / 2, top - size * 1.55);
    }
    ctx.shadowBlur = 0;
  }

  // --- 저장 -----------------------------------------------------------------

  /** 장면이 이번 프레임을 그린 직후, 화면에 넘기기 전에 읽는다 */
  private async capture(): Promise<File> {
    await document.fonts.ready;
    this.write();
    window.dispatchEvent(new Event("resize")); // 멈춰 있는 화면도 한 번 다시 그린다
    return new Promise((resolve, reject) => {
      requestAnimationFrame(() => {
        const page = document.createElement("canvas");
        page.width = this.words.width;
        page.height = this.words.height;
        const ctx = page.getContext("2d");
        // 편집하는 사이 자정이 지나면 양의 화면이 뒤에 붙으므로, 글자를 맨 나중에 얹는다
        const scenes = this.container.querySelectorAll("canvas:not(.poster-words)");
        for (const layer of [...scenes, this.words]) {
          ctx?.drawImage(layer as HTMLCanvasElement, 0, 0, page.width, page.height);
        }
        page.toBlob((blob) => {
          const { date, animal } = this.look as Look;
          const day = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
          if (blob) resolve(new File([blob], `${animal}-${day}.png`, { type: "image/png" }));
          else reject(new Error("Empty poster"));
        }, "image/png");
      });
    });
  }

  private async save(): Promise<void> {
    try {
      const file = await this.capture();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      this.say("저장했어요");
    } catch {
      this.say("저장하지 못했어요. 다시 눌러 주세요");
    }
  }

  private async share(): Promise<void> {
    try {
      await navigator.share({ files: [await this.capture()] });
    } catch (error) {
      if ((error as Error).name !== "AbortError") this.say("공유하지 못했어요. 저장을 눌러 주세요");
    }
  }
}
