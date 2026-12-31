/**
 * 통통한 숫자. 60x100 칸 안에 중심선만 적어 둔다.
 */
const GLYPHS: Record<string, string> = {
  "0": "M13 32a17 19 0 0 1 34 0v36a17 19 0 0 1 -34 0z",
  "1": "M16 24L34 13V87",
  "2": "M13 33a17 20 0 0 1 34 0c0 13 -8 20 -18 32L13 87H48",
  "3": "M14 25a17 16 0 1 1 17 23a18 19.5 0 1 1 -19 25",
  "4": "M39 87V13L11 66H50",
  "5": "M46 13H18L15 45q6 -4 14 -4a19 23 0 0 1 0 46q-10 0 -16 -9",
  "6": "M41 13Q12 34 12 66a18 21 0 1 0 36 0a18 19 0 0 0 -34 -8",
  "7": "M12 13H48L25 87",
  "8": "M30 13a15 17 0 0 1 0 34a15 17 0 0 1 0 -34zM30 47a18 20 0 0 1 0 40a18 20 0 0 1 0 -40z",
  ":": "M12 33v.01M12 72v.01",
  "9": "M19 87Q48 66 48 34a18 21 0 1 0 -36 0a18 19 0 0 0 34 8",
};
const WIDTH = 60;
const GAP = 10;
const COLON = 24;
const LINE = 112;

const measure = (row: string) =>
  [...row].reduce((sum, char) => sum + (char === ":" ? COLON : WIDTH) + GAP, -GAP);

/** 부드러운 가장자리까지 포함한 털 반지름(칸 단위) */
const REACH = 24;
const RINGS = 48;

/**
 * 숫자의 털 두께를 그린다. 빨강은 중심선에서 1, 털끝에서 0인 거리값이고
 * 초록은 숫자의 오른짝이다. 돌려주는 값은 한 칸의 픽셀 크기.
 */
export function drawTime(
  ctx: CanvasRenderingContext2D,
  time: string,
  width: number,
  height: number,
  poster: boolean,
): number {
  const stacked = width / height < 0.7;
  const rows = stacked ? time.split(":") : [time];
  const wide = Math.max(...rows.map(measure));
  const tall = rows.length * LINE - (LINE - 100);
  const scale = Math.min(
    (width * 0.74) / wide,
    (height * (poster ? 0.2 : stacked ? 0.44 : 0.33)) / tall,
  );
  // 위에 달린 라벨과 겹치지 않게 내린다. 낮은 화면에서는 라벨이 옆으로 비켜난다
  const top = height > 460 ? 126 : 16;

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  // 겹치는 획에서는 더 두꺼운 쪽만 남긴다
  ctx.globalCompositeOperation = "lighten";
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.save();
  const middle = poster ? height * 0.21 : Math.max(height * 0.4, top + (tall * scale) / 2);
  ctx.translate(width / 2, middle);
  ctx.scale(scale, scale);
  rows.forEach((row, index) => {
    let x = -measure(row) / 2;
    for (const char of row) {
      const advance = char === ":" ? COLON : WIDTH;
      ctx.save();
      ctx.translate(x, -tall / 2 + index * LINE);
      ctx.fillStyle = "#0f0";
      ctx.fillRect(advance / 2, -10, advance / 2 + GAP / 2, 120);
      const line = new Path2D(GLYPHS[char]);
      const core = char === ":" ? 4 : 0;
      for (let ring = 0; ring < RINGS; ring++) {
        const depth = (ring + 1) / RINGS;
        ctx.strokeStyle = `rgb(${Math.round(depth * 255)}, 0, 0)`;
        ctx.lineWidth = 2 * (core + REACH * (1 - ring / RINGS));
        ctx.stroke(line);
      }
      ctx.restore();
      x += advance + GAP;
    }
  });
  ctx.restore();
  return scale;
}
