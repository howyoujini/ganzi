import { ImageResponse } from "@vercel/og";
import { feastOn } from "../src/feasts.js";

/** scripts/og.mjs가 밑그림을 찍어 둔 해. 그 밖의 해에는 계절 그림에 날짜만 얹는다 */
const YEAR = 2027;
/** 말의 해의 마지막 날 */
const HORSE = "2026-12-31";
const SEASONS = ["spring", "summer", "autumn", "winter"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SEOUL = 9 * 3600;

/** 한국의 오늘에 맞는 공유 이미지. `?date=2027-05-05`로 다른 날을 미리 볼 수 있다. */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const asked = url.searchParams.get("date");
  const seconds = Math.floor(Date.now() / 1000) + SEOUL;
  const key =
    asked && /^\d{4}-\d{2}-\d{2}$/.test(asked)
      ? asked
      : new Date(seconds * 1000).toISOString().slice(0, 10);
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  const own = key === HORSE || (year === YEAR && feastOn(date));
  const name = own ? key : SEASONS[Math.floor(((date.getMonth() + 10) % 12) / 3)];
  const text = `${key.slice(5).replace("-", ".")} ${WEEKDAYS[date.getDay()]}`;

  // 자정이 지나면 다음 날 그림이 되도록 그때까지만 보관한다
  const left = asked ? 60 : 86_400 - (seconds % 86_400);
  const headers = { "cache-control": `public, max-age=0, s-maxage=${left}` };
  const picture = await fetch(`${url.origin}/og/${name}.jpg`);
  if (!picture.ok) return Response.redirect(`${url.origin}/og-image.png`, 302);
  if (own) {
    return new Response(picture.body, { headers: { ...headers, "content-type": "image/jpeg" } });
  }

  const src = await picture.arrayBuffer();
  const label = {
    position: "absolute",
    top: 18,
    width: 1200,
    display: "flex",
    justifyContent: "center",
    fontSize: 26,
    lineHeight: "32px",
    color: "#2a0f14",
  };
  const page = {
    type: "div",
    key: null,
    props: {
      style: { display: "flex" },
      children: [
        { type: "img", props: { src, width: 1200, height: 630 } },
        { type: "div", props: { style: label, children: text } },
      ],
    },
  };
  return new ImageResponse(page, { width: 1200, height: 630, headers });
}
