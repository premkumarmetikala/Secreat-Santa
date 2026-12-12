import { managed, managedOp } from "../managed.mjs";
import { settings, send, database, unavailable } from "../cloud.mjs";
import { exchange } from "../exchange.mjs";
export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Use POST" });
  const config = settings();
  if (!config) return send(res, 503, unavailable);
  const token = /^Bearer (\S+)$/.exec(req.headers.authorization || "")?.[1];
  if (!token) return send(res, 401, { error: "Please sign in again." });
  let body;
  try {
    if (req.headers["content-type"]?.split(";")[0] !== "application/json")
      throw Error();
    body = req.body;
    if (body === undefined) {
      let raw = "";
      for await (const b of req.setEncoding("utf8")) {
        raw += b;
        if (raw.length > 50000) throw Error();
      }
      body = raw;
    }
    if (typeof body === "string" || Buffer.isBuffer(body))
      body = JSON.parse(body.toString());
    if (
      !body ||
      JSON.stringify(body).length > 50000 ||
      (!managedOp(body.op) &&
        ![
          "read",
          "join",
          "create",
          "draw",
          "wish",
          "progress",
          "message",
        ].includes(body.op))
    )
      throw Error();
  } catch {
    return send(res, 400, { error: "Invalid game request." });
  }
  try {
    const db = database(config);
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user?.id)
      return send(res, 401, { error: "Please sign in again." });
    if (managedOp(body.op))
      return send(
        res,
        200,
        await managed(body, data.user.id, db, null, data.user),
      );
    return send(res, 200, await exchange(body, data.user.id, db));
  } catch (error) {
    if (error.cause === 400) return send(res, 400, { error: error.message });
    console.error("Exchange request failed", error.code || "unknown");
    return send(res, 500, {
      error:
        "Could not update this exchange. Check the database setup and try again.",
    });
  }
}
