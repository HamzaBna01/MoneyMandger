export function photoSource(photo?: { data: Uint8Array } | null) {
  return photo ? "data:image/webp;base64," + Buffer.from(photo.data).toString("base64") : null;
}

// Only keep a small, decoded and re-encoded thumbnail, never the original or its metadata.
export async function thumbnail(file: File) {
  if (!file.size || file.size > 512 * 1024) return null;
  try {
    const { default: sharp } = await import("sharp");
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 1024 * 1024 });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format)) return null;
    const result = await image.rotate().resize(256, 256).webp({ quality: 82 }).toBuffer();
    return result.length <= 60 * 1024 ? new Uint8Array(result) : null;
  } catch {
    return null;
  }
}
