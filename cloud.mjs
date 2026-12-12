import { createClient } from "@supabase/supabase-js";

export function settings() {
  const {
    SUPABASE_URL: url,
    SUPABASE_PUBLISHABLE_KEY: pub = process.env.SUPABASE_PUBLIC_KEY,
    SUPABASE_SECRET_KEY: key = process.env.SUPABASE_SERVICE_KEY,
  } = process.env;
  if (
    !url ||
    !pub ||
    !key ||
    pub === key ||
    !pub.startsWith("sb_publishable_") ||
    !key.startsWith("sb_secret_") ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)
  )
    return null;
  return { url, pub, key };
}
export function send(res, status, value) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  res.statusCode = status;
  res.end(JSON.stringify(value));
}
export const unavailable = {
  error: "Check the three Supabase settings in Vercel and redeploy.",
};
let db;
export function database({ url, key }) {
  return (db ??= createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }));
}
