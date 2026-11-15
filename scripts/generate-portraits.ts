/**
 * S13 imagery pass — generates fictional sample portraits for seed data.
 * People depicted are entirely fictional (নমুনা); no real persons.
 * Output: public/images/samples/<name>.png (later compressed by compress-images.ts)
 */
import ZAI from "z-ai-web-dev-sdk";
import fs from "fs";
import path from "path";

const OUT_DIR = path.join(process.cwd(), "public", "images", "samples");

const PORTRAITS: Array<{ file: string; prompt: string }> = [
  {
    file: "member-1",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional middle-aged Bangladeshi man around 55 years old, a dignified fruit wholesale trader, short grey-streaked hair and neatly trimmed beard, wearing a clean white panjabi, warm confident smile, soft studio lighting, warm cream background, high quality, detailed",
  },
  {
    file: "member-2",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional Bangladeshi man around 40 years old, a fruit trader, clean shaven, wearing a light green casual shirt, friendly dignified expression, soft studio lighting, warm neutral beige background, high quality, detailed",
  },
  {
    file: "member-3",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional Bangladeshi woman around 38 years old, a respected fruit business owner, wearing an elegant teal saree with modest jewellery, gentle confident smile, soft studio lighting, warm cream background, high quality, detailed",
  },
  {
    file: "committee-4",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional senior Bangladeshi man around 60 years old, wearing glasses and a crisp white shirt, grey hair, dignified trustworthy expression like a cooperative treasurer, soft studio lighting, warm neutral background, high quality, detailed",
  },
  {
    file: "committee-5",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional young Bangladeshi man around 33 years old, short black hair, wearing a navy blue shirt, energetic friendly smile, soft studio lighting, warm beige background, high quality, detailed",
  },
  {
    file: "committee-6",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional Bangladeshi woman around 45 years old, wearing a deep maroon saree and simple earrings, calm dignified expression, soft studio lighting, warm cream background, high quality, detailed",
  },
  {
    file: "committee-7",
    prompt:
      "Photorealistic professional head-and-shoulders portrait of a fictional Bangladeshi man around 48 years old, full black beard, wearing a checked shirt, warm humble smile of a market committee member, soft studio lighting, warm neutral background, high quality, detailed",
  },
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const zai = await ZAI.create();

  for (const p of PORTRAITS) {
    const outPath = path.join(OUT_DIR, `${p.file}.png`);
    if (fs.existsSync(outPath)) {
      console.log(`skip (exists): ${p.file}`);
      continue;
    }
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const res = await zai.images.generations.create({ prompt: p.prompt, size: "1024x1024" });
        const b64 = res.data?.[0]?.base64;
        if (!b64) throw new Error("empty base64");
        fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
        console.log(`ok: ${p.file} (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
        done = true;
      } catch (err) {
        console.error(`attempt ${attempt} failed for ${p.file}:`, err instanceof Error ? err.message : err);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 1500 * attempt));
      }
    }
    if (!done) console.error(`FAILED permanently: ${p.file}`);
  }
  console.log("portrait generation finished");
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
