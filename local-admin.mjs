import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { check } from "./exchange.mjs";
const digest = (s) => createHash("sha256").update(s).digest("hex");
export async function localAdmin(db, a, token) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS organizers(email TEXT PRIMARY KEY,company TEXT,salt TEXT,password TEXT);CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,email TEXT,expires INTEGER)",
  );
  if (["register", "login"].includes(a.op)) {
    const email = String(a.email).trim().toLowerCase();
    check(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
        a.password?.length >= 8 &&
        a.password.length <= 128,
      "Use a valid email and a password of 8–128 characters.",
    );
    let u = db.prepare("SELECT * FROM organizers WHERE email=?").get(email);
    const salt = u?.salt || randomBytes(16).toString("hex");
    const password = await promisify(scrypt)(a.password, salt, 64);
    if (a.op === "register") {
      check(
        !u && a.company?.trim(),
        "Enter your name or sign in if already registered.",
      );
      db.prepare("INSERT INTO organizers VALUES(?,?,?,?)").run(
        email,
        a.company.trim(),
        salt,
        password.toString("hex"),
      );
    } else
      check(
        u && timingSafeEqual(Buffer.from(u.password, "hex"), password),
        "Email or password is incorrect.",
      );
    const key = randomBytes(32).toString("hex");
    db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
      digest(key),
      email,
      Date.now() + 7 * 86400000,
    );
    return { token: key, company: u?.company || a.company };
  }
  if (a.op === "logout") {
    db.prepare("DELETE FROM sessions WHERE key=?").run(digest(token));
    return { done: true };
  }
  const session = db
    .prepare("SELECT email FROM sessions WHERE key=? AND expires>?")
    .get(digest(token), Date.now());
  check(session, "Sign in to your admin account.");
  return {
    id: "admin:" + digest(session.email),
    email: session.email,
    email_confirmed_at: true,
    local: true,
  };
}
