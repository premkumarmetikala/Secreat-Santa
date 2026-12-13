import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROME,
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 850 } });
  p.setDefaultTimeout(12000);
  await p.goto("http://127.0.0.1:3222");
  const button = (name) => p.getByRole("button", { name, exact: true });
  async function probe(name) {
    const b = button(name);
    await p.mouse.move(5, 5);
    await b.scrollIntoViewIfNeeded();
    await p.waitForTimeout(400);
    const read = () =>
      b.evaluate((el) => {
        const r = el.getBoundingClientRect(),
          s = getComputedStyle(el);
        return {
          bounds: [r.left, r.top, r.width, r.height].map(Math.round),
          paint: [s.filter, s.backgroundColor, s.borderColor],
        };
      });
    const base = await read();
    await b.hover();
    await p.waitForTimeout(400);
    const hover = await read();
    assert.deepEqual(base.bounds, hover.bounds, name);
    assert.equal(base.paint[1], hover.paint[1], name + " hover changed fill");
    assert.notDeepEqual(base.paint, hover.paint, name);
    await p.mouse.down();
    await p.waitForTimeout(400);
    const active = await read();
    assert.deepEqual(base.bounds, active.bounds, name);
    assert.notDeepEqual(hover.paint, active.paint, name);
    await p.mouse.move(5, 5);
    await p.mouse.up();
    console.log(name, "stable");
  }
  await probe("Admin Login");
  await probe("Enable music");
  await button("Admin Login").click();
  await p.locator("[name=email]").waitFor();
  await probe("Sign in");
  await button("Sign in").click();
  await p.locator("[aria-invalid=true]:focus").waitFor();
  await p.getByRole("alert").waitFor();
  await p.keyboard.press("Escape");
  await p.locator("[name=email]").waitFor({ state: "hidden" });
  await p.getByText("Skip to gift and team options").focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(900);
  await probe("Open my gift");
  await probe("How to play");
  await button("How to play").click();
  await probe("Try a sample game");
  await probe("Close");
  await button("Try a sample game").click();
  await probe("Draw names");
  await button("Draw names").click();
  await probe("Reveal your recipient");
  await button("Reveal your recipient").click();
  await p.waitForSelector(".track");
  await probe("Purchased");
  await probe("Send a secret note");
  await probe("See the finale");
} finally {
  await browser.close();
}
