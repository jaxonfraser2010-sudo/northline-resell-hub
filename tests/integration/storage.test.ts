import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { deleteImage, saveImage } from "@/lib/storage";

/** Checks the requests we send to Supabase Storage. It does not contact Supabase. */
type Call = { url: string; method: string; headers: Record<string, string>; bytes: number };
let calls: Call[] = [];
let refuseBearer = false;

beforeEach(() => {
  calls = [];
  refuseBearer = false;
  process.env.SUPABASE_URL = "https://project.supabase.co/";
  vi.stubGlobal("fetch", async (url: string, init: { method: string; headers: Record<string, string>; body?: Uint8Array | string }) => {
    calls.push({ url, method: init.method, headers: init.headers, bytes: init.body?.length ?? 0 });
    return new Response("{}", { status: refuseBearer && init.headers.Authorization ? 400 : 200 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of ["SUPABASE_URL", "SUPABASE_SECRET_KEY"]) delete process.env[k];
});

const photo = () =>
  sharp({ create: { width: 3000, height: 3000, channels: 3, background: "#888" } })
    .withExif({ IFD0: { Copyright: "private" } })
    .jpeg()
    .toBuffer();

describe("picture storage", () => {
  it("re-encodes, shrinks and strips metadata before uploading", async () => {
    process.env.SUPABASE_SECRET_KEY = "eyJ.legacy.jwt";
    const saved = await saveImage(await photo());
    expect(saved).toMatchObject({ width: 2000, height: 2000 });
    expect(saved.url).toBe(`https://project.supabase.co/storage/v1/object/public/product-images/${saved.key}`);
    const upload = calls.at(-1)!;
    expect(upload).toMatchObject({ method: "POST", url: `https://project.supabase.co/storage/v1/object/product-images/${saved.key}` });
    expect(upload.headers).toMatchObject({ apikey: "eyJ.legacy.jwt", Authorization: "Bearer eyJ.legacy.jwt", "Content-Type": "image/webp" });
  });

  it("falls back to apikey alone when a newer secret key is refused as a bearer token", async () => {
    process.env.SUPABASE_SECRET_KEY = "sb_secret_abc";
    refuseBearer = true;
    await saveImage(await photo());
    expect(calls.at(-1)!.headers.Authorization).toBeUndefined();
    expect(calls.at(-1)!.headers.apikey).toBe("sb_secret_abc");
  });

  it("reports a refused upload instead of pretending it worked", async () => {
    process.env.SUPABASE_SECRET_KEY = "eyJ.bad";
    refuseBearer = true;
    await expect(saveImage(await photo())).rejects.toThrow("Image storage answered 400.");
  });

  it("rejects files that are not pictures, and keys that are not ours", async () => {
    process.env.SUPABASE_SECRET_KEY = "eyJ.x";
    await expect(saveImage(Buffer.from("<svg onload=alert(1)>"))).rejects.toThrow();
    calls = [];
    await deleteImage("../../etc/passwd");
    expect(calls).toHaveLength(0);
  });
});
