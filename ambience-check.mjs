import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROME,
});
try {
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [320, 665],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1000,
    });
    p.setDefaultTimeout(4000);
    await p.goto("http://127.0.0.1:3222");
    await p.locator("nav").waitFor();
    await p.mouse.move(110, 180);
    await p.waitForTimeout(100);
    assert.equal((await p.locator(".iceTrail").count()) > 0, width > 1000);
    await p.getByRole("slider").press("ArrowRight");
    assert.equal(await p.evaluate(() => localStorage.santaVolume), "0.49");
    await p.getByLabel("Mute", { exact: true }).click();
    await p.reload();
    await p.getByLabel("Enable sound").click();
    await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: "/tmp/story" + width + ".png" });
    await p.getByText("Admin Login", { exact: true }).click();
    await p.locator("[name=email]").waitFor();
    await p.waitForTimeout(500);
    await p.screenshot({ path: "/tmp/account" + width + ".png" });
    await p.close();
    console.log(width, "passed");
  }
} finally {
  await browser.close();
}
