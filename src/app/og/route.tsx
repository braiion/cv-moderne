import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cvContent } from "@/lib/cv-data";

/** Sharing image: the portrait beside the name, the role and one sentence in the page language. */
export async function GET(request: Request) {
  const locale = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "fr";
  const { personal, hero } = cvContent[locale];
  const [portrait, medium, extraBold] = await Promise.all([
    readFile(join(process.cwd(), "src/app/og/portrait.jpg"), "base64"),
    readFile(join(process.cwd(), "src/app/og/hanken-grotesk-medium.ttf")),
    readFile(join(process.cwd(), "src/app/og/hanken-grotesk-extrabold.ttf")),
  ]);

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#f3f3f1", color: "#111111", fontFamily: "Hanken Grotesk", fontWeight: 500 }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 696, padding: "0 56px" }}>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.025em" }}>{personal.firstName}</div>
        <div style={{ fontSize: 80, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.025em" }}>
          {personal.lastName[0] + personal.lastName.slice(1).toLowerCase()}
        </div>
        <div style={{ marginTop: 30, fontSize: 34, fontWeight: 800, lineHeight: 1.2, textWrap: "balance" }}>{personal.title}</div>
        <div style={{ marginTop: 22, fontSize: 28, lineHeight: 1.4, color: "#444444" }}>{hero.kicker}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- next/image does not run inside ImageResponse */}
      <img src={`data:image/jpeg;base64,${portrait}`} alt="" width={504} height={630} />
    </div>,
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Hanken Grotesk", data: medium, weight: 500 },
        { name: "Hanken Grotesk", data: extraBold, weight: 800 },
      ],
      headers: { "Cache-Control": "public, max-age=86400" },
    },
  );
}
