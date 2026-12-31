import { now as currentTime } from "../utils/now";

/** 날짜, 시각, 하단 타임라인, 다크 모드 버튼. 2026의 시계 틀. */
export class ClockUI {
  private container: HTMLElement;
  private clockElement: HTMLElement | null = null;
  private timeElement: HTMLElement | null = null;
  private shownDay: string = "";
  private today: string = "";
  private currentSecond: number = -1;
  private isDarkMode: boolean = false;
  private modeToggleButton: HTMLElement | null = null;
  private progressBarContainer: HTMLElement | null = null;
  private horseIndicator: HTMLElement | null = null;

  private previewButton: HTMLElement | null = null;
  private styleSheet: HTMLElement | null = null;

  /** onPreview를 주면 '미리 2027 보기' 버튼이 생긴다. */
  constructor(container: HTMLElement, onDarkToggle: () => void, onPreview?: () => void) {
    this.container = container;
    this.setupClock();
    this.setupModeToggle(onDarkToggle);
    this.setupProgressBar();
    if (onPreview) this.setupPreview(onPreview);
    this.applyColors();
    window.addEventListener("resize", this.updateTimeMarkersVisibility);
  }

  private setupClock(): void {
    this.clockElement = document.createElement("div");
    this.clockElement.style.cssText = `
      position: absolute;
      top: clamp(16px, 5%, 10%);
      left: 50%;
      transform: translateX(-50%);
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: clamp(32px, 8vw, 56px);
      font-weight: 300;
      color: #2a2a2a;
      letter-spacing: clamp(4px, 1vw, 8px);
      pointer-events: none;
      user-select: none;
      text-align: center;
      width: 90%;
      max-width: 600px;
    `;

    // 시간 표시 엘리먼트 (매 프레임 업데이트)
    this.timeElement = document.createElement("div");
    this.timeElement.style.cssText = `
      font-size: clamp(48px, 12vw, 100px);
      font-weight: 500;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: clamp(4px, 1vw, 10px) 0;
    `;

    this.clockElement.appendChild(this.timeElement);
    this.container.appendChild(this.clockElement);

    this.updateTime();
  }

  /** 위쪽 날짜는 그림이 가리키는 날이다. 시각과 타임라인은 언제나 지금이다. */
  private updateDate(date: Date, feast = ""): void {
    if (!this.clockElement || !this.timeElement) return;

    // 날짜가 바뀌었을 때만 업데이트
    if (this.shownDay === date.toDateString()) return;
    this.shownDay = date.toDateString();

    const year = date.getFullYear();
    const months = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const month = months[date.getMonth()];
    const dayStr = date.getDate().toString().padStart(2, "0");

    // 날짜 엘리먼트들을 timeElement 앞에 삽입
    const dateHTML = `
      <div class="day" style="font-size: clamp(14px, 3vw, 24px); letter-spacing: clamp(3px, 0.8vw, 6px); margin-bottom: clamp(2px, 0.5vw, 4px);">${year}</div>
      <div style="font-size: clamp(20px, 5vw, 36px); letter-spacing: clamp(2px, 0.5vw, 4px); margin-bottom: clamp(6px, 1.5vw, 12px);"><span class="day">${month} ${dayStr}</span>${feast && `<span style="margin-left: 0.7em; font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; font-size: max(13px, 0.44em); font-weight: 400; letter-spacing: 0.02em; vertical-align: 0.28em;">${feast}</span>`}</div>
    `;

    // 기존 날짜 엘리먼트 제거 후 새로 추가
    const existingDateElements = this.clockElement.querySelectorAll("div:not(:last-child)");
    existingDateElements.forEach((el) => {
      el.remove();
    });
    this.timeElement.insertAdjacentHTML("beforebegin", dateHTML);
  }

  private updateTime(): void {
    if (!this.timeElement) return;

    const now = currentTime();
    const seconds = now.getSeconds();

    // 초가 바뀌었을 때만 업데이트
    if (this.currentSecond === seconds) return;
    this.currentSecond = seconds;

    const hour24 = now.getHours();
    const ampm = hour24 >= 12 ? "PM" : "AM";
    const hours = hour24.toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const secondsStr = seconds.toString().padStart(2, "0");

    this.timeElement.innerHTML = `${hours}:${minutes}:${secondsStr} <span style="font-size: clamp(16px, 4vw, 28px); font-weight: 400;">${ampm}</span>`;
  }

  /** feast는 그날이 공휴일일 때의 이름 */
  update(date: Date, feast?: string): void {
    this.updateDate(date, feast);
    this.updateTime();
    this.updateProgressBar();
  }

  private setupModeToggle(onDarkToggle: () => void): void {
    this.modeToggleButton = document.createElement("button");
    this.modeToggleButton.className = "tool";
    this.modeToggleButton.textContent = "Dark";
    this.modeToggleButton.style.cssText = `
      position: absolute;
      top: clamp(12px, 3vw, 24px);
      right: clamp(12px, 3vw, 24px);
      padding: clamp(10px, 2vw, 12px) clamp(16px, 4vw, 24px);
      min-width: 44px;
      min-height: 44px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: clamp(14px, 2.5vw, 16px);
      font-weight: 500;
      letter-spacing: clamp(1px, 0.3vw, 2px);
      border: 1px solid #2a2a2a;
      background: transparent;
      color: #2a2a2a;
      cursor: pointer;
      transition: all 0.3s ease;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    `;
    this.modeToggleButton.addEventListener("click", onDarkToggle);
    this.container.appendChild(this.modeToggleButton);
  }

  private setupPreview(onPreview: () => void): void {
    this.previewButton = document.createElement("button");
    this.previewButton.className = "tool";
    this.previewButton.textContent = "미리 2027 보기";
    this.previewButton.style.cssText = `
      position: absolute;
      left: 50%;
      bottom: clamp(92px, 13vh, 128px);
      transform: translateX(-50%);
      min-height: 44px;
      padding: 0 24px;
      font-family: 'Cormorant Garamond', "Apple SD Gothic Neo", "Malgun Gothic", sans-serif;
      font-size: 16px;
      font-weight: 500;
      font-variant-numeric: lining-nums;
      white-space: nowrap;
      border: 1px solid #2a2a2a;
      background: transparent;
      color: #2a2a2a;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    `;
    this.previewButton.addEventListener("click", onPreview);
    this.container.appendChild(this.previewButton);
  }

  private setupProgressBar(): void {
    this.progressBarContainer = document.createElement("div");
    this.progressBarContainer.className = "tool";
    this.progressBarContainer.style.cssText = `
      position: absolute;
      bottom: clamp(20px, 2vh, 80px);
      left: 0;
      width: 100%;
      pointer-events: none;
      user-select: none;
    `;

    // Progress bar track (wider to allow scrolling effect)
    const track = document.createElement("div");
    track.className = "progress-track";
    track.style.cssText = `
      position: relative;
      width: 300%;
      left: -100%;
      height: 2px;
      background: #e6e6e6;
      border-radius: 1px;
      transition: transform 0.5s ease-out;
    `;

    // Date markers container (matches track width)
    const markersContainer = document.createElement("div");
    markersContainer.className = "progress-markers";
    markersContainer.style.cssText = `
      position: relative;
      width: 300%;
      left: -100%;
      height: 30px;
      margin-top: 12px;
      transition: transform 0.5s ease-out;
    `;

    // Date labels (9 days to fill 300% width), text is filled by updateDateLabels
    const daySpacingPercent = 100 / 9; // 11.11%

    for (let i = -4; i <= 4; i++) {
      const dayIndex = i + 4; // Convert -4~4 to 0~8
      const position = dayIndex * daySpacingPercent; // Position at 0:00 of each day

      const marker = document.createElement("div");
      marker.style.cssText = `
        position: absolute;
        left: ${position}%;
        transform: translateX(-50%);
        display: flex;
        flex-direction: column;
        align-items: center;
      `;

      // Tick mark (positioned to cross the track line, centered on it)
      const tick = document.createElement("div");
      tick.className = "progress-tick";
      tick.style.cssText = `
        position: absolute;
        top: -17px;
        width: 2px;
        height: 10px;
        background: #aaa;
      `;

      // Label
      const label = document.createElement("div");
      label.className = "progress-date-label";
      label.style.cssText = `
        font-family: 'Cormorant Garamond', Georgia, serif;
        font-size: clamp(12px, 2.5vw, 16px);
        font-weight: 400;
        color: #2a2a2a;
        letter-spacing: 1px;
        white-space: nowrap;
        margin-top: 8px;
        ${i === 0 ? "font-weight: 500;" : ""}
      `;

      marker.appendChild(tick);
      marker.appendChild(label);
      markersContainer.appendChild(marker);
    }

    // Time markers across the entire progress bar (300% width)
    // Will be hidden on mobile via updateTimeMarkersVisibility
    const daySpacing = 100 / 9; // 11.11%
    const hours = [0, 3, 6, 9, 12, 15, 18, 21];

    // Helper to create time marker
    const createTimeMarker = (position: number, label: string) => {
      const timeMarker = document.createElement("div");
      timeMarker.className = "time-marker";
      timeMarker.style.cssText = `
        position: absolute;
        left: ${position}%;
        top: 4px;
        transform: translateX(-50%);
        font-family: 'Cormorant Garamond', Georgia, serif;
        font-size: clamp(11px, 2vw, 14px);
        color: #999;
        white-space: nowrap;
      `;
      timeMarker.textContent = label;
      track.appendChild(timeMarker);
    };

    // Add time markers for each day (9 days, indices 0-8, today is index 4)
    for (let dayIndex = 0; dayIndex < 9; dayIndex++) {
      const dayStart = dayIndex * daySpacing; // Start of day section
      const dayEnd = (dayIndex + 1) * daySpacing; // End of day section

      hours.forEach((hour) => {
        const progress = hour / 24;
        const position = dayStart + progress * (dayEnd - dayStart);
        createTimeMarker(position, `${hour.toString().padStart(2, "0")}`);
      });
    }

    // Add opacity animation keyframes
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
      @keyframes horsePulse {
        0%, 100% { opacity: 0.4; }
        50% { opacity: 1; }
      }
    `;
    document.head.appendChild(styleSheet);
    this.styleSheet = styleSheet;

    // Horse indicator (fixed at center of container)
    this.horseIndicator = document.createElement("div");
    this.horseIndicator.style.cssText = `
      position: absolute;
      left: 50%;
      top: -10px;
      width: 20px;
      height: 20px;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 10;
      animation: horsePulse 1.5s ease-in-out infinite;
    `;

    this.horseIndicator.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 20 20">
        <circle cx="10" cy="10" r="6" fill="#cc1100"/>
      </svg>
    `;

    this.progressBarContainer.appendChild(track);
    this.progressBarContainer.appendChild(markersContainer);
    this.progressBarContainer.appendChild(this.horseIndicator);
    this.container.appendChild(this.progressBarContainer);

    // Initial position update
    this.updateProgressBar();
    this.updateTimeMarkersVisibility();
  }

  private updateTimeMarkersVisibility = (): void => {
    if (!this.progressBarContainer) return;

    const isMobile = window.innerWidth < 768;
    const timeMarkers = this.progressBarContainer.querySelectorAll(".time-marker");
    timeMarkers.forEach((tm) => {
      (tm as HTMLElement).style.display = isMobile ? "none" : "block";
    });
  };

  private updateProgressBar(): void {
    if (!this.progressBarContainer) return;

    const now = currentTime();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();

    // Calculate progress through the day (0 to 1)
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    const dayProgress = totalSeconds / 86400; // 86400 seconds in a day

    // With 9 days on 300% track, each day spans 11.11%
    // Today (index 4) starts at 44.44% of the track
    const daySpacing = 100 / 9; // 11.11%
    const todayStart = 4 * daySpacing; // 44.44%
    const currentPosition = todayStart + dayProgress * daySpacing;

    // Translate track so current position is at center (50%)
    // translateX = (50 - currentPosition)% of track width
    const translateX = 50 - currentPosition;

    const dayChanged = this.today !== now.toDateString();
    if (dayChanged) {
      this.today = now.toDateString();
      this.updateDateLabels(now);
    }

    const track = this.progressBarContainer.querySelector(".progress-track") as HTMLElement;
    const markers = this.progressBarContainer.querySelector(".progress-markers") as HTMLElement;

    for (const element of [track, markers]) {
      if (!element) continue;
      // 날짜가 바뀌면 라벨도 하루 밀리므로 미끄러지지 않고 바로 옮긴다
      if (dayChanged) element.style.transition = "none";
      element.style.transform = `translateX(${translateX}%)`;
      if (dayChanged) {
        element.getBoundingClientRect();
        element.style.transition = "transform 0.5s ease-out";
      }
    }
  }

  setDark(dark: boolean): void {
    if (dark === this.isDarkMode) return;
    this.isDarkMode = dark;
    this.applyColors();
  }

  private applyColors(): void {
    const dark = this.isDarkMode;
    const text = dark ? "#f5f5f5" : "#2a2a2a";

    if (this.clockElement) this.clockElement.style.color = text;
    if (this.modeToggleButton) this.modeToggleButton.textContent = dark ? "Light" : "Dark";
    for (const button of [this.modeToggleButton, this.previewButton]) {
      if (!button) continue;
      button.style.borderColor = text;
      button.style.color = text;
    }
    if (this.previewButton) {
      this.previewButton.style.backgroundColor = dark
        ? "rgb(26 26 26 / 0.7)"
        : "rgb(255 255 255 / 0.7)";
    }
    this.updateProgressBarColors(text, dark ? "#666" : "#ccc", dark ? "#777" : "#999");
  }

  private get pieces(): HTMLElement[] {
    const { clockElement, modeToggleButton, previewButton, progressBarContainer } = this;
    return [clockElement, modeToggleButton, previewButton, progressBarContainer].filter(
      (element) => element !== null,
    );
  }

  /** 말이 뭉친 뒤에 나타난다. */
  fadeIn(delay: number): void {
    for (const element of this.pieces) {
      element.animate({ opacity: [0, 1] }, { duration: 900, delay, fill: "backwards" });
    }
  }

  /** 다른 띠로 넘어갈 때 시계 틀을 거둔다. */
  fadeOut(): void {
    window.removeEventListener("resize", this.updateTimeMarkersVisibility);
    this.styleSheet?.remove();
    for (const element of this.pieces) {
      element.style.pointerEvents = "none";
      const fade = element.animate({ opacity: [1, 0] }, { duration: 700, fill: "forwards" });
      fade.onfinish = () => element.remove();
    }
  }

  private updateDateLabels(now: Date): void {
    const labels = this.progressBarContainer?.querySelectorAll(".progress-date-label");
    labels?.forEach((label, index) => {
      const date = new Date(now);
      date.setDate(date.getDate() + index - 4);
      const month = (date.getMonth() + 1).toString().padStart(2, "0");
      const day = date.getDate().toString().padStart(2, "0");
      label.textContent = index === 4 ? "Today" : `${month}.${day}`;
    });
  }

  private updateProgressBarColors(textColor: string, trackColor: string, hourColor: string): void {
    if (!this.progressBarContainer) return;

    const track = this.progressBarContainer.querySelector("div") as HTMLElement;
    if (track) {
      track.style.background = trackColor;
    }

    const labels = this.progressBarContainer.querySelectorAll(".progress-date-label");
    labels.forEach((label) => {
      (label as HTMLElement).style.color = textColor;
    });

    const ticks = this.progressBarContainer.querySelectorAll(".progress-tick");
    ticks.forEach((tick) => {
      (tick as HTMLElement).style.background = trackColor;
    });

    const timeMarkers = this.progressBarContainer.querySelectorAll(".time-marker");
    timeMarkers.forEach((tm) => {
      (tm as HTMLElement).style.color = hourColor;
    });
  }
}
