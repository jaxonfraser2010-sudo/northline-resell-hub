import { readLocalImage } from "@/lib/storage";

/** Serves uploads kept on this machine. In production they come from Supabase Storage. */
export async function GET(_request: Request, { params }: RouteContext<"/uploads/[key]">) {
  const image = await readLocalImage((await params).key);
  if (!image) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
