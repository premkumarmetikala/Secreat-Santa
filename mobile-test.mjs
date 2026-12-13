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
  let games = [];
  await p.route("**/api", (r) => r.fulfill({ json: { games } }));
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
  await p.waitForFunction(
    () => document.querySelector("canvas").dataset.quality === "1920",
  );
  await tap("Admin Login");
  await tap("Create an account");
  await p.getByText("Continue with Google").waitFor();
  const email = p.locator("[name=email]");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/sign-up.png" });
  await email.fill("test@example.org");
  await tap("Sign in");
  assert.equal(await email.inputValue(), "test@example.org");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/sign-in.png" });
  await tap("Create an account");
  await p.locator("[name=companyName]").fill("Prem");
  await p.locator("[name=password]").fill("testing123");
  await tap("Show password");
  assert.equal(await p.locator("[name=password]").getAttribute("type"), "text");
  await tap("Create account");
  await p.getByText(/Confirm your email/).waitFor();
  assert(calls.includes("/auth/v1/signup"));
  await tap("Back to sign in");
  await tap("Email link");
  await tap("Email me a sign-in link");
  await p.getByText(/Use the sign-in link/).waitFor();
  assert(calls.includes("/auth/v1/otp"));
  await tap("Back to sign in");
  await tap("Forgot password?");
  await p.locator("[name=email]").fill("test@example.org");
  await tap("Send reset link");
  await p.getByText(/Check your inbox/).waitFor();
  assert(calls.includes("/auth/v1/recover"));
  for (const type of ["signup", "recovery", "magiclink"]) {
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
    if (type === "signup") {
      await p.getByText("Save exchange", { exact: true }).waitFor();
      games = [
        { title: "Team party", code: "A", count: 3, date: "2099-12-25" },
      ];
    } else await p.getByRole("button", { name: /Team party/ }).waitFor();
  }
  console.log(
    "Passed mobile reversal, resize, email and reset with simulated Auth",
  );
} finally {
  await browser.close();
}
