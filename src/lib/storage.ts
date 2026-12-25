import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getStore } from "@netlify/blobs";
import sharp from "sharp";
import { host } from "./env";

const BUCKET = "product-images";
const LOCAL_DIR = path.join(process.cwd(), ".data", "uploads");
const KEY = /^[0-9a-f-]{36}\.webp$/;
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

function supabase() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  /**
   * Older keys are JWTs and need both headers. Newer "sb_secret_" keys are accepted in
   * Authorization only when they match apikey, so if that is refused, apikey goes alone.
   */
  const call = async (path: string, init: { method: string; headers?: Record<string, string>; body?: BodyInit }) => {
    const send = (auth: Record<string, string>) =>
      fetch(`${url}/storage/v1/${path}`, { ...init, headers: { ...init.headers, ...auth }, signal: AbortSignal.timeout(20_000) });
    const first = await send({ apikey: key, Authorization: `Bearer ${key}` });
    return [400, 401, 403].includes(first.status) && key.startsWith("sb_") ? send({ apikey: key }) : first;
  };
  return { url, call };
}

/** Netlify keeps files for each site. They last across deployments, and need no settings. */
const netlify = () => (host() === "netlify" ? getStore({ name: BUCKET, consistency: "strong" }) : null);

/** Hosted sites have no lasting disk of their own, so uploads need one of the stores above. */
export const storageReady = () => Boolean(supabase()) || host() !== "vercel";

let bucketChecked = false;

/**
 * Re-encodes every upload. That proves the file really is an image and strips
 * metadata such as the GPS position phones embed in photographs.
 */
export async function saveImage(input: Buffer): Promise<{ url: string; key: string; width: number; height: number }> {
  const { data, info } = await sharp(input, { limitInputPixels: 60_000_000, failOn: "error" })
    .rotate()
    .resize({ width: 2000, height: 2500, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86 })
    .toBuffer({ resolveWithObject: true });
  const key = `${randomUUID()}.webp`;
  const remote = supabase();
  if (remote) {
    if (!bucketChecked) {
      // Creating a bucket that already exists returns an error we can ignore.
      await remote.call("bucket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, allowed_mime_types: ["image/webp"] }),
      });
      bucketChecked = true;
    }
    const res = await remote.call(`object/${BUCKET}/${key}`, {
      method: "POST",
      headers: { "Content-Type": "image/webp", "Cache-Control": "max-age=31536000" },
      body: new Uint8Array(data),
    });
    if (!res.ok) throw new Error(`Image storage answered ${res.status}.`);
    return { url: `${remote.url}/storage/v1/object/public/${BUCKET}/${key}`, key, width: info.width, height: info.height };
  }
  if (!storageReady()) throw new Error("Image storage is not configured. Connect Supabase first.");
  const blobs = netlify();
  if (blobs) {
    await blobs.set(key, new Blob([new Uint8Array(data)], { type: "image/webp" }));
  } else {
    await mkdir(LOCAL_DIR, { recursive: true });
    await writeFile(path.join(LOCAL_DIR, key), data);
  }
  return { url: `/uploads/${key}`, key, width: info.width, height: info.height };
}

export async function deleteImage(key: string): Promise<void> {
  if (!KEY.test(key)) return;
  const remote = supabase();
  const blobs = netlify();
  if (remote) await remote.call(`object/${BUCKET}/${key}`, { method: "DELETE" });
  else if (blobs) await blobs.delete(key);
  else await rm(path.join(LOCAL_DIR, key), { force: true });
}

/** Reads a picture this site serves itself, from /uploads. */
export async function readUpload(key: string): Promise<Buffer | null> {
  if (!KEY.test(key)) return null;
  const blobs = netlify();
  if (blobs) {
    const found = await blobs.get(key, { type: "arrayBuffer" });
    return found && Buffer.from(found);
  }
  return readFile(path.join(LOCAL_DIR, key)).catch(() => null);
}
