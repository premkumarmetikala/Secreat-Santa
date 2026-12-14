import { managed, managedOp } from "./managed.mjs";
import { localAdmin } from "./local-admin.mjs";
import { networkInterfaces } from "node:os";
import { pathToFileURL } from "node:url";
import { createServer } from "node:http";
import { check, exchange } from "./exchange.mjs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
const createClient =
  process.env.SUPABASE_URL &&
  (await import("@supabase/supabase-js")).createClient;
const {
  SUPABASE_URL: url,
  SUPABASE_SERVICE_KEY: key,
  SUPABASE_PUBLIC_KEY: pub,
  PORT = 3000,
  DB = "games.sqlite",
} = process.env;
if ((url || key || pub) && !(url && key && pub))
  throw Error("Incomplete Supabase configuration");
const cloud =
    url && createClient(url, key, { auth: { persistSession: false } }),
  db = !cloud && new DatabaseSync(DB);
db?.exec(
  "CREATE TABLE IF NOT EXISTS games(code TEXT PRIMARY KEY,body TEXT,rev INTEGER DEFAULT 0)",
);
function adapters() {
  if (process.env.LAN_IP)
    return {
      manual: [
        { address: process.env.LAN_IP, family: "IPv4", internal: false },
      ],
    };
  try {
    return networkInterfaces();
  } catch {
    return {};
  }
}
const rates = new Map();
setInterval(() => rates.clear(), 60000).unref();
export const markServer = (html) =>
  html.replace(/<html(?=[ >])/i, '<html data-exchange="online"');
export async function handleGame(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.url === "/favicon.ico") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.url === "/config") {
    const local =
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress,
      ) &&
      /^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(
        req.headers.host || "",
      );
    const lan =
      local && !req.headers["x-forwarded-for"]
        ? Object.entries(adapters())
            .sort(
              ([a], [b]) =>
                Number(!/^en|^wl/.test(a)) - Number(!/^en|^wl/.test(b)),
            )
            .flatMap(([, items]) => items || [])
            .filter(
              (i) =>
                !i.internal &&
                i.family === "IPv4" &&
                /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(
                  i.address,
                ),
            )
            .map((i) => "http://" + i.address + ":" + req.socket.localPort)
        : [];

    return res.end(
      JSON.stringify({ mode: cloud ? "supabase" : "sqlite", url, pub, lan }),
    );
  }
  try {
    check(req.method === "POST", "Use a POST request");
    const ip = req.socket.remoteAddress;
    rates.set(ip, (rates.get(ip) || 0) + 1);
    check(rates.get(ip) < 1200, "Please wait a minute");
    check(req.headers["content-type"] === "application/json");
    let raw = "";
    for await (const b of req.setEncoding("utf8")) {
      raw += b;
      check(raw.length < 50000);
    }
    const t = req.headers.authorization?.slice(7);
    const a = JSON.parse(raw);
    if (!cloud && ["register", "login", "logout"].includes(a.op)) {
      check(
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip),
        "Manage this local game on the host computer.",
      );
      return res.end(JSON.stringify(await localAdmin(db, a, t || "")));
    }
    let id, user;
    if (cloud) {
      user = (await cloud.auth.getUser(t)).data.user;
      id = user?.id;
      check(id, "Please sign in again");
    } else {
      check(/^[a-f0-9]{64}$/.test(t));
      id = createHash("sha256").update(t).digest("hex");
    }
    if (managedOp(a.op)) {
      if (!cloud && a.op !== "redeem") {
        user = await localAdmin(db, a, t);
        id = user.id;
      }
      return res.end(JSON.stringify(await managed(a, id, cloud, db, user)));
    }
    res.end(JSON.stringify(await exchange(a, id, cloud, db)));
  } catch (e) {
    res.statusCode = e.cause === 400 ? 400 : 500;
    res.end(
      JSON.stringify({
        error: e.cause === 400 ? e.message : "Server unavailable. Try again.",
      }),
    );
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const html = Buffer.from(
    markServer(
      readFileSync(new URL("./dist/index.html", import.meta.url), "utf8"),
    ),
  );
  const mime = {
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg",
    ".ttf": "font/ttf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".png": "image/png",
    ".ico": "image/x-icon",
    ".svg": "image/svg+xml",
    ".xml": "application/xml; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
  };
  createServer((req, res) => {
    const cleanUrl = (req.url || "/").split("?")[0];
    if (
      cleanUrl === "/api" ||
      cleanUrl === "/config"
    )
      return handleGame(req, res);
    if (cleanUrl !== "/" && cleanUrl !== "/index.html" && !cleanUrl.includes("..")) {
      try {
        const file = readFileSync(new URL("./dist" + cleanUrl, import.meta.url));
        const ext = cleanUrl.slice(cleanUrl.lastIndexOf(".")).toLowerCase();
        if (mime[ext]) res.setHeader("Content-Type", mime[ext]);
        res.setHeader(
          "Cache-Control",
          cleanUrl.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=86400",
        );
        if (
          /\.(js|css|xml|txt|svg)$/.test(ext) &&
          String(req.headers["accept-encoding"] || "").includes("gzip")
        ) {
          res.setHeader("Content-Encoding", "gzip");
          return res.end(gzipSync(file));
        }
        return res.end(file);
      } catch {}
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.end(html);
  }).listen(+PORT, () => console.log("Listening on " + PORT));
}
