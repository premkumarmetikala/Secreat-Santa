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
writeFileSync(path, html);
console.log("Marked dist/index.html for Vercel");
