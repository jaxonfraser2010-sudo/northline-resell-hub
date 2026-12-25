import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { logoText } from "./names";
import { readLocalImage } from "./storage";

const WIDTH = 1200;
const HEIGHT = 630;

async function loadPicture(url: string): Promise<Buffer | null> {
  try {
    if (url.startsWith("/uploads/")) return await readLocalImage(url.slice("/uploads/".length));
    if (/^\/images\/[\w/-]+\.jpg$/.test(url)) return await readFile(path.join(process.cwd(), "public", url));
    if (url.startsWith("https://")) {
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    }
  } catch {
    // Fall through: a preview without a picture is better than none.
  }
  return null;
}

/** Shrinks and re-encodes to JPEG. Some apps skip previews over about 300 KB. */
async function respond(image: ImageResponse): Promise<Response> {
  const jpeg = await sharp(Buffer.from(await image.arrayBuffer())).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}

async function picture(url: string | undefined, width: number, position: string) {
  const raw = url ? await loadPicture(url) : null;
  if (!raw) return null;
  const out = await sharp(raw).resize(width, HEIGHT, { fit: "cover", position }).jpeg({ quality: 88 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

const font = () => readFile(path.join(process.cwd(), "src/fonts/tenor-sans.woff"));
const fonts = async () => [{ name: "Tenor", data: await font(), weight: 400 as const, style: "normal" as const }];

export async function siteCard(brand: string, headline: string, heroUrl: string): Promise<Response> {
  const src = await picture(heroUrl, WIDTH, "right");
  return respond(
    new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0c", color: "#fff", fontFamily: "Tenor" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        {src && <img src={src} width={WIDTH} height={HEIGHT} style={{ position: "absolute", inset: 0 }} />}
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 64px", width: 640 }}>
          <div style={{ fontSize: 46, letterSpacing: 18 }}>{logoText(brand)}</div>
          <div style={{ fontSize: 58, lineHeight: 1.08 }}>{headline}</div>
        </div>
      </div>,
      { width: WIDTH, height: HEIGHT, fonts: await fonts() },
    ),
  );
}

export async function productCard(input: { store: string; brand: string; name: string; line: string; imageUrl?: string }): Promise<Response> {
  const src = await picture(input.imageUrl, 540, "centre");
  return respond(
    new ImageResponse(
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#fff", color: "#0b0b0c", fontFamily: "Tenor" }}>
        <div style={{ display: "flex", width: 540, height: HEIGHT, background: "#e3e3e4" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          {src && <img src={src} width={540} height={HEIGHT} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "60px 56px", width: 660 }}>
          <div style={{ fontSize: 34, letterSpacing: 13 }}>{logoText(input.store)}</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 28, color: "#5b5d62" }}>{input.brand}</div>
            <div style={{ fontSize: 52, lineHeight: 1.12, marginTop: 10 }}>{input.name}</div>
            <div style={{ fontSize: 28, marginTop: 26 }}>{input.line}</div>
          </div>
        </div>
      </div>,
      { width: WIDTH, height: HEIGHT, fonts: await fonts() },
    ),
  );
}
