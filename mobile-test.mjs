import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROME,
});
const origin = "http://127.0.0.1:3222";
try {
  const p = await browser.newPage({
    viewport: { width: 360, height: 720 },
    hasTouch: true,
    isMobile: true,
  });
  p.setDefaultTimeout(5500);
  p.on("pageerror", console.error);
  const calls = [];
  await p.route("**/config", (r) =>
    r.fulfill({ json: { url: origin, pub: "fake", mode: "supabase" } }),
  );
  await p.route("**/auth/v1/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    calls.push(path);
    return r.fulfill({
      json: path.endsWith("settings")
        ? { external: { google: true } }
        : path.endsWith("user")
          ? { id: "test", email: "test@example.org", user_metadata: {} }
          : {},
    });
  });
  await p.route("**/api", (r) => r.fulfill({ json: { games: [] } }));
  const tap = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto(origin);
  const frame = (i) =>
    p.waitForFunction(
      (x) => document.querySelector("canvas")?.dataset.frame === String(x),
      i,
    );
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() => scrollTo(0, 9999));
    await frame(110);
    await p.evaluate(() => scrollBy(0, -42));
    await p.setViewportSize({ width: 360, height: 830 });
    await p.waitForTimeout(300);
    await frame(110);
    if (!i) {
      await p.evaluate(() => scrollTo(0, 0));
      await frame(0);
    }
  }
  await tap("Create for your team");
  await p.getByText("Continue with Google").waitFor();
  await p.locator("[name=email]").fill("test@example.org");
  await tap("Email me a sign-in link");
  await p.getByText(/Open the link/).waitFor();
  assert(calls.includes("/auth/v1/otp"));
  await tap("Back to sign in");
  await tap("Use a password");
  await tap("Forgot password?");
  await p.locator("[name=email]").fill("test@example.org");
  await tap("Send reset link");
  await p.getByText(/Check your inbox/).waitFor();
  assert(calls.includes("/auth/v1/recover"));
  for (const type of ["recovery", "magiclink"]) {
    await p.goto("about:blank");
    await p.goto(
      origin +
        "/#access_token=test&refresh_token=test&expires_in=3600&token_type=bearer&type=" +
        type,
    );
    if (type === "recovery") {
      await p.locator("[name=password]").fill("valid-test-password");
      await tap("Save new password");
    }
    await p.getByText("Create exchange", { exact: true }).waitFor();
  }
  console.log(
    "Passed mobile reversal, resize, email and reset with simulated Auth",
  );
} finally {
  await browser.close();
}
