import assert from "node:assert/strict";
import { chromium } from "playwright";
let browser = await chromium.launch({
  executablePath: process.env.TEST_CHROME,
});
const url = "http://127.0.0.1:3222";
async function page(link = url) {
  let p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 375, height: 812 },
  });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(6000);
  await p.goto(link);
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
try {
  const p = await page();
  await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForFunction(
    () => document.querySelector("canvas").dataset.frame === "110",
  );
  await p.waitForTimeout(550);
  await p.screenshot({ path: "/tmp/end.png" });
  const tap = (name) => click(p, name);
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await p.route("**/config", async (route) => {
    await gate;
    await route.continue();
  });
  await tap("Admin Login");
  await tap("Create an account");
  const fill = (key, v) => p.locator("input[name=" + key + "]").fill(v);
  assert.deepEqual(
    await p
      .locator(".account input")
      .evaluateAll((fields) => fields.map((f) => f.name)),
    ["companyName", "email", "password"],
  );
  await p.screenshot({ path: "/tmp/newsignup.png", fullPage: true });
  release();
  await fill("companyName", "Office");
  await fill("email", "test@example.org");
  await fill("password", "Christmas!123");
  await tap("Create account");
  assert.equal(await p.locator("[name=company]").inputValue(), "Office");
  await fill("title", "Snow");
  await fill("amount", "200.50");
  assert.equal(
    await p
      .locator(".money")
      .evaluate((el) => getComputedStyle(el).outlineStyle),
    "solid",
  );
  assert.equal(
    await p
      .locator("[name=amount]")
      .evaluate((el) => getComputedStyle(el).outlineStyle),
    "none",
  );
  await p.screenshot({ path: "/tmp/budget.png", fullPage: true });
  for (let i = 1; i <= 3; i++)
    await p.getByLabel("Player " + i + " name").fill("Player " + i);
  const third = p.getByLabel("Player 3 name");
  await third.fill("  PLAYER 1 ");
  await tap("Save exchange");
  assert(await third.evaluate((el) => document.activeElement === el));
  await third.fill("Player 3");
  await tap("Add player");
  await p.getByLabel("Player 4 name").waitFor();
  await tap("Remove player 4");
  p.once("dialog", (d) => d.dismiss());
  await tap("Close");
  await tap("Save exchange");
  await tap("Exchanges");
  await tap("Sign out");
  await fill("email", "test@example.org");
  await fill("password", "Christmas!123");
  await p
    .locator(".organizer")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await p.getByRole("button", { name: /Snow/ }).click();
  const draft = p.getByRole("button", { name: "Save players" });
  assert(await draft.isDisabled());
  await draft.hover();
  assert.equal(
    await draft.evaluate((el) => getComputedStyle(el).filter),
    "none",
  );
  await tap("Draw names");
  await tap("Cancel");
  await tap("Draw names");
  await tap("Lock and draw");
  const copyLink = p.getByRole("button", { name: "Copy link for Player 1" });
  await copyLink.hover();
  assert.equal(
    await copyLink.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await copyLink.click();
  await p.getByText("Copied", { exact: true }).waitFor();
  await p.screenshot({ path: "/tmp/invites.png", fullPage: true });
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: "Replace link" }).first().click();
  await p.getByText("New invitation created.").waitFor();
  await tap("Refresh status");
  const code = (await p.locator(".code").first().innerText()).replaceAll(
    " ",
    "",
  );
  const link = url + "/#invite=" + code;
  const guest = await page(link);
  await click(guest, "Open my gift");
  await click(guest, "Reveal your recipient");
  await guest.waitForSelector(".track");
  await guest.getByRole("button", { name: "Purchased" }).click();
  await guest.locator("[aria-label=Purchased][aria-pressed=true]").waitFor();
  await guest.reload();
  await guest.evaluate(() =>
    scrollTo(0, document.documentElement.scrollHeight),
  );
  await guest.waitForTimeout(400);
  await guest.screenshot({ path: "/tmp/returning.png" });
  assert.equal(
    await guest.locator(".journey").getByText("Saved exchanges").count(),
    0,
  );
  await click(guest, "How to play");
  await click(guest, "Saved exchanges");
  await guest.waitForTimeout(400);
  await guest.screenshot({ path: "/tmp/saved.png" });
  await click(guest, "Snow");
  await guest.locator("[aria-label=Purchased][aria-pressed=true]").waitFor();
  const second = await page(link);
  await click(second, "Open my gift");
  await second
    .getByText(/already|used/i)
    .first()
    .waitFor();
  await tap("Refresh status");
  await p.getByText("1 of 3 opened").waitFor();
  await tap("Delete exchange");
  const remove = p.getByRole("button", { name: "Delete permanently" });
  await remove.waitFor();
  assert.equal(await remove.getAttribute("data-action"), "destructive");
  await tap("Cancel");
  await tap("Delete exchange");
  await p.locator("[name=confirm]").fill("Different exchange");
  await tap("Delete permanently");
  assert(
    await p
      .locator("[name=confirm]")
      .evaluate((el) => document.activeElement === el),
  );
  await p.locator("[name=confirm]").fill("Snow");
  await tap("Delete permanently");
  await p.getByText("No exchanges yet.").waitFor();
  await guest.locator(".home").waitFor({ timeout: 8500 });
  console.log("Passed admin and private draw");
} finally {
  await browser.close();
}
