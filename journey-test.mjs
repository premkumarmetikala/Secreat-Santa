import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.TEST_CHROME });
try {
  for (const [width, height] of [
    [320, 665],
    [768, 1024],
    [1440, 900],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const tap = (name) => p.getByRole("button", { name, exact: true }).click();
    const check = async (stage) => {
      await p.waitForTimeout(530);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        stage,
      );
      assert(
        (await p.locator('[data-action="primary"]:visible').count()) <= 1,
        stage + " has competing primary actions",
      );
      if (width === 320) await p.screenshot({ path: "/tmp/" + stage + ".png" });
    };
    await p.goto("http://127.0.0.1:3222");
    assert.equal(await p.locator("audio,nav input,.audioSwap").count(), 0);
    await p.getByText("Skip to gift and team options").focus();
    await p.keyboard.press("Enter");
    await p.waitForTimeout(450);
    assert(
      await p
        .locator("input[name=secret]")
        .evaluate((i) => i === document.activeElement),
    );
    const field = p.locator("input[name=secret]");
    assert.equal(
      await field.evaluate((i) => getComputedStyle(i).boxShadow),
      "none",
    );
    assert.equal(
      await field.evaluate((i) => getComputedStyle(i).outlineStyle),
      "none",
    );
    await p.screenshot({ path: "/tmp/focus-" + width + ".png" });
    assert.equal(await p.locator(".nextActions .claim button").count(), 1);
    assert.equal(await p.locator('.claim [data-action="primary"]').count(), 1);
    const fills = await p
      .locator("nav button")
      .evaluateAll((nodes) =>
        nodes.map((n) => getComputedStyle(n).backgroundColor),
      );
    assert.equal(fills.length, 3);
    assert.equal(new Set(fills).size, 1);
    assert.notEqual(fills[0], "rgba(0, 0, 0, 0)");
    const admin = p.locator("nav .guide");
    assert(
      await admin.evaluate((el) => {
        const css = getComputedStyle(el);
        return (
          css.borderWidth === "0px" &&
          css.textDecorationLine === "none" &&
          el.clientHeight >= 44
        );
      }),
    );
    await tap("Enable music");
    await tap("Mute music");
    await tap("Admin Login");
    await p.locator("[name=email]").waitFor();
    await p.keyboard.press("Escape");
    await tap("How to play");
    const guide = p.getByRole("dialog");
    await guide.getByText("Reveal your match").waitFor();
    assert.equal(await guide.locator('[data-action="primary"]').count(), 0);
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/help" + width + ".png" });
    await tap("Try a sample game");
    await p.getByText("My wishlist").waitFor();
    await check("sample");
    await tap("Draw names");
    await p.getByLabel("Reveal your recipient").waitFor();
    await check("draw");
    await tap("Reveal your recipient");
    await p.waitForSelector(".track");
    await check("reveal");
    for (const step of ["Purchased", "Wrapped", "Ready"]) {
      await tap(step);
      await p
        .locator('.track [aria-label="' + step + '"][aria-pressed=true]')
        .waitFor();
    }
    await tap("Send a secret note");
    await p.fill("textarea", "Happy Christmas!");
    await tap("Send anonymously");
    await tap("Inbox (2)");
    await tap("Close");
    await tap("My wishlist");
    await p.fill("textarea", "A new book");
    await tap("Save wishlist");
    await tap("Hide recipient");
    await tap("View saved match");
    await tap("See the finale");
    await tap("Open the present");
    await p.getByText("Return home").waitFor();
    await check("finale");
    await tap("Return home");
    await p.getByText("Scroll", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
