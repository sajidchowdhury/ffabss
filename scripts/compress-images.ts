/**
 * S13 image pass — optimizes brand images and converts generated portraits.
 * - logo.jpg / hero-market.jpg: recompress in place (JPEG q82) when smaller
 * - placeholder-*.png: palette-compress in place
 * - public/images/samples/*.png: resize 512x512, convert to JPEG, remove PNG
 */
import sharp from "sharp";
import fs from "fs";
import path from "path";

const IMG = path.join(process.cwd(), "public", "images");
const SAMPLES = path.join(IMG, "samples");

async function compressJpegInPlace(file: string, quality = 82): Promise<void> {
  const full = path.join(IMG, file);
  const before = fs.statSync(full).size;
  const buf = await sharp(full).jpeg({ quality, mozjpeg: true, progressive: true }).toBuffer();
  if (buf.length < before) {
    fs.writeFileSync(full, buf);
    console.log(`${file}: ${(before / 1024).toFixed(0)}KB -> ${(buf.length / 1024).toFixed(0)}KB`);
  } else {
    console.log(`${file}: kept (${(before / 1024).toFixed(0)}KB)`);
  }
}

async function compressPngInPlace(file: string): Promise<void> {
  const full = path.join(IMG, file);
  const before = fs.statSync(full).size;
  const buf = await sharp(full)
    .png({ palette: true, quality: 80, compressionLevel: 9, effort: 8 })
    .toBuffer();
  if (buf.length < before) {
    fs.writeFileSync(full, buf);
    console.log(`${file}: ${(before / 1024).toFixed(0)}KB -> ${(buf.length / 1024).toFixed(0)}KB`);
  } else {
    console.log(`${file}: kept (${(before / 1024).toFixed(0)}KB)`);
  }
}

async function convertPortraits(): Promise<void> {
  if (!fs.existsSync(SAMPLES)) return;
  const pngs = fs.readdirSync(SAMPLES).filter((f) => f.endsWith(".png"));
  for (const png of pngs) {
    const src = path.join(SAMPLES, png);
    const out = path.join(SAMPLES, png.replace(/\.png$/, ".jpg"));
    await sharp(src)
      .resize(512, 512, { fit: "cover", position: "top" })
      .jpeg({ quality: 82, mozjpeg: true, progressive: true })
      .toBuffer()
      .then((buf) => fs.writeFileSync(out, buf));
    fs.unlinkSync(src);
    console.log(`${png} -> ${path.basename(out)} (${(fs.statSync(out).size / 1024).toFixed(0)}KB)`);
  }
}

async function main() {
  await compressJpegInPlace("logo.jpg");
  await compressJpegInPlace("hero-market.jpg");
  await compressPngInPlace("placeholder-avatar.png");
  await compressPngInPlace("placeholder-business.png");
  await convertPortraits();
  console.log("image pass finished");
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
