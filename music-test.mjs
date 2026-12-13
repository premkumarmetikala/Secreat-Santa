import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.TEST_CHROME });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  await p.addInitScript(() => {
    const create = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const g = create.call(this);
      window.master ??= g;
      return g;
    };
    const start = OscillatorNode.prototype.start;
    window.beats = [];
    OscillatorNode.prototype.start = function (t) {
      window.beats.push(t);
      return start.call(this, t);
    };
  });
  await p.goto("http://127.0.0.1:3222");
  const tap = (name) => p.getByRole("button", { name, exact: true }).click();
  await tap("Enable music");
  await p.waitForTimeout(2500);
  const level = () => p.evaluate(() => window.master.gain.value);
  const high = await level();
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(5300);
  const low = await level();
  const ticks = await p.evaluate(() =>
    window.beats.filter((t, i, a) => a[i - 1] === t),
  );
  console.log({ high, low, ticks });
  assert(high > low && low > 0.1);
  assert(ticks.at(-1) - ticks.at(-2) > ticks[1] - ticks[0]);
  await tap("Mute music");
  await p.waitForTimeout(1700);
  assert((await level()) < 0.01);
  await tap("Enable music");
  await tap("Admin Login");
  await p.locator("[name=email]").waitFor();
  assert.equal(await p.getByRole("dialog").count(), 0);
  assert.equal(await p.locator("nav").count(), 0);
  assert.equal(await p.evaluate(() => window.master.context.state), "closed");
  await tap("Create an account");
  await p.locator("[name=companyName]").waitFor();
  assert.equal(await p.locator("nav").count(), 0);
  const back = p.getByRole("button", { name: "Sign in", exact: true });
  await back.hover();
  assert.equal(
    await back.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await p.screenshot({ path: "/tmp/inline.png" });
} finally {
  await b.close();
}
