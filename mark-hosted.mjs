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
// Fetch the opening frames while the offline-compatible app bundle streams.
writeFileSync(
  path,
  html.replace(
    /<html[^>]*>/,
    '$&<link rel="preload" href="/film/hd-0.bin" as="fetch" crossorigin="anonymous">',
  ),
);
