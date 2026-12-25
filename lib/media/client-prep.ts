// Client-side image preprocessing before upload.
//
// Why: mobile browsers (especially iOS Safari) hand us HEIC files from the
// camera roll + raw camera captures can be 10+ MB. Rather than hoping the
// server can decode and reshape all of that under a Worker CPU budget, we:
//   1) decode via <img> (Safari handles HEIC natively here; Chrome handles
//      JPEG/PNG/WebP/AVIF/GIF),
//   2) draw to a canvas at a sane max dimension,
//   3) export as JPEG at ~0.85 quality.
//
// Server still re-encodes to WebP (and caps at 1800px), but by then the file
// is a small normalized JPEG — fast decode, predictable CPU.

const MAX_DIMENSION = 2400;
const JPEG_QUALITY = 0.85;

export async function preprocessImageForUpload(file: File): Promise<Blob> {
  // Skip non-images unchanged — the server will reject.
  if (!file.type.startsWith("image/") && !/\.(heic|heif|jpe?g|png|webp|avif|gif|bmp)$/i.test(file.name)) {
    return file;
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (!img.naturalWidth || !img.naturalHeight) {
      throw new Error("could not decode image");
    }

    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.drawImage(img, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob) throw new Error("canvas export failed");
    return blob;
  } catch (err) {
    // Likely HEIC/HEIF on a non-Safari browser. Point the user at the fix.
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".heic") || lower.endsWith(".heif") || file.type === "image/heic" || file.type === "image/heif") {
      throw new Error(
        "this browser can't decode HEIC — on iPhone: Settings → Camera → Formats → Most Compatible, then re-export the photo"
      );
    }
    throw err instanceof Error ? err : new Error("image preprocessing failed");
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Picks a filename the server will accept once the image is a JPEG.
export function jpegFilename(original: string): string {
  const base = original.replace(/\.[^.]+$/, "") || "upload";
  return `${base}.jpg`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error("image decode failed"));
    img.src = src;
  });
}
