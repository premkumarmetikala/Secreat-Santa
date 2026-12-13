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
  const origin = "http://127.0.0.1:" + server.address().port;
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 700,
      isMobile: width < 700,
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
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
            (!exact || f.quality === "1920") &&
            Number(f.sourceFrame) <= 110 &&
            f.sourceFrame === String(n)
          );
        },
        [n, exact],
      );
    await loaded(0);
    const sizes = await p
      .locator(".storyTitle")
      .evaluateAll((elements) =>
        elements.map((e) => parseFloat(getComputedStyle(e).fontSize)),
      );
    assert(sizes.every((n) => n <= 80));
    await p.evaluate(() => {
      window.seen = new Set();
      const el = document.querySelector("canvas");
      new MutationObserver(() =>
        window.seen.add(Number(el.dataset.sourceFrame)),
      ).observe(el, {
        attributes: true,
        attributeFilter: ["data-source-frame"],
      });
    });
    const scroll = p.getByRole("button", { name: "Scroll", exact: true });
    if (width < 700) await scroll.tap();
    else await scroll.click();
    await loaded(110);
    const seen = await p.evaluate(() => Array.from(window.seen));
    console.log(width, sizes, seen.length, "distinct frames");
    assert(seen.length > 55 && seen.every((i) => i <= 110));
    await p.getByRole("button", { name: "Open my gift" }).waitFor();
    await p.screenshot({ path: "/tmp/scroll" + width + ".png" });
    for (const n of [74, 59, 61, 34, 80, 110, 75])
      await seek(n).then(() => loaded(n, false));
    release();
    await loaded(75);
    await seek(0);
    await loaded(0);
    await scroll.click();
    await p.waitForTimeout(1200);
    await p.mouse.wheel(0, -100);
    await p.waitForTimeout(650);
    assert(
      await p.evaluate(
        () => scrollY < document.documentElement.scrollHeight * 0.6,
      ),
    );
    await seek(110);
    await loaded(110);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
  server.close();
}
