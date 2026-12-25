"use client";

import { useRef, useState } from "react";

/** Shrinks large phone photographs in the browser, so they upload quickly and fit the limit. */
async function shrink(file: File): Promise<File> {
  if (file.size < 1_500_000) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}

export function ImagePicker({ label = "Picture" }: { label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("JPEG, PNG or WebP. Portrait pictures, 4 wide by 5 tall, look best.");
  return (
    <div>
      <label className="mb-1.5 block text-sm" htmlFor="file">
        {label}
      </label>
      <input
        ref={input}
        id="file"
        name="file"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="field text-sm file:mr-4 file:border-0 file:bg-transparent file:underline"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file || !input.current) return;
          try {
            const small = await shrink(file);
            const list = new DataTransfer();
            list.items.add(small);
            input.current.files = list.files;
            setNote(`Ready to upload (${Math.max(1, Math.round(small.size / 1024))} KB).`);
          } catch {
            setNote("This file could not be opened as a picture. Try saving it as JPEG.");
          }
        }}
      />
      <p className="mt-1.5 text-xs text-graphite">{note}</p>
    </div>
  );
}
