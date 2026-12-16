import "server-only";
import sharp from "sharp";

/** Avatar image processing: real type by magic bytes, ICO → PNG, 256×256 WebP, no metadata. */

export type ImageKind = "jpeg" | "png" | "webp" | "ico";
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function sniff(buf: Buffer): ImageKind | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.readUInt16LE(0) === 0 && buf.readUInt16LE(2) === 1 && buf.readUInt16LE(4) > 0) return "ico";
  return null; // SVG, GIF, HTML and everything else are refused
}

/**
 * Pick the largest image in an .ico and return it as something sharp reads:
 * PNG entries are returned as-is; BMP (DIB) entries are decoded to raw RGBA.
 */
async function icoToPng(buf: Buffer): Promise<Buffer> {
  const count = buf.readUInt16LE(4);
  let best: { w: number; size: number; offset: number } | null = null;
  for (let i = 0; i < count; i++) {
    const e = 6 + i * 16;
    if (e + 16 > buf.length) break;
    const w = buf[e] || 256;
    const size = buf.readUInt32LE(e + 8);
    const offset = buf.readUInt32LE(e + 12);
    if (offset + size > buf.length) continue;
    if (!best || w > best.w) best = { w, size, offset };
  }
  if (!best) throw new Error("empty ico");
  const img = buf.subarray(best.offset, best.offset + best.size);
  if (sniff(img) === "png") return Buffer.from(img);

  // BITMAPINFOHEADER-based DIB: height is doubled (XOR mask + AND mask)
  const headerSize = img.readUInt32LE(0);
  const width = img.readInt32LE(4);
  const height = Math.abs(img.readInt32LE(8)) / 2;
  const bpp = img.readUInt16LE(14);
  if (width <= 0 || height <= 0 || width > 512 || height > 512 || (bpp !== 32 && bpp !== 24)) throw new Error(`unsupported ico (${bpp}bpp)`);
  const stride = Math.ceil((width * bpp) / 32) * 4;
  const pixels = img.subarray(headerSize);
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = pixels.subarray((height - 1 - y) * stride); // bottom-up
    for (let x = 0; x < width; x++) {
      const s = x * (bpp / 8);
      const d = (y * width + x) * 4;
      rgba[d] = row[s + 2];
      rgba[d + 1] = row[s + 1];
      rgba[d + 2] = row[s];
      rgba[d + 3] = bpp === 32 ? row[s + 3] : 255;
    }
  }
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

/** Validate and normalise: returns a 256×256 WebP (q80) with all metadata stripped. */
export async function processAvatar(buf: Buffer): Promise<Buffer> {
  if (buf.length > MAX_IMAGE_BYTES) throw new Error("too large");
  const kind = sniff(buf);
  if (!kind) throw new Error("not a JPG, PNG, WebP or ICO image");
  const input = kind === "ico" ? await icoToPng(buf) : buf;
  return sharp(input, { limitInputPixels: 40_000_000, failOn: "error" })
    .rotate() // apply EXIF orientation before the metadata is dropped
    .resize(256, 256, { fit: "cover", position: "attention" })
    .webp({ quality: 80 })
    .toBuffer(); // sharp writes no EXIF/ICC/XMP unless asked to
}
