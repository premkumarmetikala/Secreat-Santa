import { settings, send, unavailable } from "../cloud.mjs";
export default function handler(req, res) {
  if (req.method !== "GET") return send(res, 405, { error: "Use GET" });
  const config = settings();
  if (!config) return send(res, 503, unavailable);
  return send(res, 200, { mode: "supabase", url: config.url, pub: config.pub });
}
