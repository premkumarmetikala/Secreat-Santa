import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
const path = "dist/index.html";
const html = readFileSync(path, "utf8").replace(
  "<html ",
  '<html data-exchange="vercel" ',
);
if (!html.includes('data-exchange="vercel"'))
  throw Error("Hosted entry missing");
if (
  process.env.SUPABASE_SERVICE_KEY &&
  html.includes(process.env.SUPABASE_SERVICE_KEY)
)
  throw Error("Private key marker in client");

// Keep every scroll frame available before the first gesture, even on a
// cold connection. Hold full detail on the opening, midpoint and gift.
const offline = readFileSync("film.bin", "utf8");
if (!html.includes(offline)) throw Error("Could not locate the embedded film");
const frames = [];
for (let section = 0; section < 24; section++) {
  const pack = readFileSync("dist/film/hd-" + section + ".bin");
  let offset = 0;
  for (let frame = 0; frame < 8; frame++) {
    const end = offset + 8 + pack.readUInt32LE(offset + 4);
    if (
      pack.toString("ascii", offset, offset + 4) !== "RIFF" ||
      end > pack.length
    )
      throw Error("Invalid film section " + section);
    const i = frames.length;
    frames.push(
      [0, 60, 110, 144, 191].includes(i)
        ? pack.toString("base64", offset, end)
        : i < 110 || i % 8 === 0
          ? (
              await sharp(pack.subarray(offset, end))
                .resize(896)
                .webp({ quality: 70, effort: 3 })
                .toBuffer()
            ).toString("base64")
          : "",
    );
    offset = end;
  }
  if (offset !== pack.length) throw Error("Unexpected frame count");
}
writeFileSync(
  path,
  html
    .replace(offline, frames.join("\n"))
    .replace(
      /<html[^>]*>/,
      '$&<link rel="preload" href="/film/hd-0.bin" as="fetch" crossorigin="anonymous">',
    ),
);
