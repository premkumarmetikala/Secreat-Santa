import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const server = createServer(async (req, res) => {
  const path = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!/^(index\.html|film\/hd-\d+\.bin)$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "Content-Type",
    path.endsWith("html") ? "text/html" : "application/octet-stream",
  );
  res.end(await readFile("dist/" + path));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROME,
});
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(8000);
  const origin = "http://127.0.0.1:" + server.address().port;
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/api/config", (r) =>
    r.fulfill({ json: { url: origin, pub: "fake" } }),
  );
  await p.route("**/auth/v1/settings", (r) =>
    r.fulfill({ json: { external: { google: false } } }),
  );
  let release;
  const wait = new Promise((r) => (release = r));
  await p.route("**/film/*", async (r) => {
    await wait;
    await r.continue();
  });
  await p.goto(origin, { waitUntil: "domcontentloaded" });
  const seek = (n) =>
    p.evaluate(
      (i) =>
        scrollTo(
          0,
          ((document.documentElement.scrollHeight -
            document.documentElement.clientHeight) *
            i) /
            110,
        ),
      n,
    );
  const loaded = (n, exact = true) =>
    p.waitForFunction(
      ([n, exact]) => {
        const f = document.querySelector("canvas")?.dataset;
        return (
          f?.frame === String(n) &&
          f.quality === "1920" &&
          Number(f.sourceFrame) <= 110 &&
          (!exact || f.sourceFrame === String(n))
        );
      },
      [n, exact],
    );
  await loaded(0);
  await seek(110);
  await loaded(110);
  await p.getByRole("button", { name: "Admin Login", exact: true }).click();
  await p.locator("#teamPassword").waitFor();
  await p.getByRole("button", { name: "Close", exact: true }).click();
  await loaded(110);
  await p.getByRole("button", { name: "Open my gift" }).waitFor();
  await seek(75);
  await loaded(75, false);
  release();
  await loaded(75);
  await seek(110);
  await loaded(110);
  assert.deepEqual(errors, []);
  console.log(
    "Hosted HD keyframes, deferred loading and return from sign-in passed",
  );
} finally {
  await browser.close();
  server.close();
}
