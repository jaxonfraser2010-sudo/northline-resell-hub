import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cronSecret } from "@/lib/cron-secret";
import { siteUrl } from "@/lib/env";
import { clientAddress } from "@/lib/rate-limit";
import { deleteImage, readUpload, saveImage, storageReady } from "@/lib/storage";

let sent: Record<string, string> = {};
vi.mock("next/headers", () => ({ headers: async () => new Headers(sent) }));
afterEach(() => vi.unstubAllEnvs());

const on = (host: string, env: Record<string, string> = {}) => {
  vi.stubEnv("BUILT_ON", host);
  for (const key of ["NEXT_PUBLIC_SITE_URL", "VERCEL_PROJECT_PRODUCTION_URL", "URL", "SUPABASE_URL", "SUPABASE_SECRET_KEY"]) vi.stubEnv(key, env[key] ?? "");
};

describe("the site's address", () => {
  it("comes from the host, unless the owner's own domain is set", () => {
    on("netlify", { URL: "https://store.netlify.app/" });
    expect(siteUrl()).toBe("https://store.netlify.app");
    on("vercel", { VERCEL_PROJECT_PRODUCTION_URL: "store.vercel.app" });
    expect(siteUrl()).toBe("https://store.vercel.app");
    on("netlify", { URL: "https://store.netlify.app", NEXT_PUBLIC_SITE_URL: "https://www.example.ca" });
    expect(siteUrl()).toBe("https://www.example.ca");
  });
});

describe("a visitor's address", () => {
  it("ignores headers a visitor could have made up", async () => {
    sent = { "x-vercel-forwarded-for": "6.6.6.6", "x-real-ip": "6.6.6.6", "x-forwarded-for": "6.6.6.6", "x-nf-client-connection-ip": "1.2.3.4" };
    on("netlify");
    expect(await clientAddress()).toBe("1.2.3.4");
    sent = { "x-nf-client-connection-ip": "6.6.6.6", "x-forwarded-for": "6.6.6.6", "x-vercel-forwarded-for": "1.2.3.4" };
    on("vercel");
    expect(await clientAddress()).toBe("1.2.3.4");
  });
});

describe("the daily clean-up's password", () => {
  it("is worked out from the setup token when none is set, and never guessable without one", () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("ADMIN_SETUP_TOKEN", "a".repeat(30));
    const derived = cronSecret();
    expect(derived).toMatch(/^[0-9a-f]{64}$/);
    vi.stubEnv("ADMIN_SETUP_TOKEN", "b".repeat(30));
    expect(cronSecret()).not.toBe(derived);
    vi.stubEnv("ADMIN_SETUP_TOKEN", "too short");
    expect(cronSecret()).toBeNull();
    vi.stubEnv("CRON_SECRET", "chosen");
    expect(cronSecret()).toBe("chosen");
  });
});

describe("pictures on Netlify", () => {
  it("are kept in Netlify's own file store, and removed from it", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "blobs-"));
    const server = new BlobsServer({ directory, token: "t" });
    const { port } = await server.start();
    try {
      const url = `http://localhost:${port}`;
      on("netlify", { URL: "https://store.netlify.app" });
      vi.stubEnv("NETLIFY_BLOBS_CONTEXT", Buffer.from(JSON.stringify({ edgeURL: url, uncachedEdgeURL: url, siteID: "s", token: "t" })).toString("base64"));
      expect(storageReady()).toBe(true);
      const saved = await saveImage(await sharp({ create: { width: 900, height: 900, channels: 3, background: "#888" } }).png().toBuffer());
      expect(saved.url).toBe(`/uploads/${saved.key}`);
      expect(await sharp((await readUpload(saved.key))!).metadata()).toMatchObject({ format: "webp", width: 900 });
      expect(await readUpload("../../etc/passwd")).toBeNull();
      await deleteImage(saved.key);
      expect(await readUpload(saved.key)).toBeNull();
    } finally {
      await server.stop();
      await rm(directory, { recursive: true, force: true });
    }
  });

  it("need Supabase on Vercel, which keeps no files", () => {
    on("vercel");
    expect(storageReady()).toBe(false);
  });
});
