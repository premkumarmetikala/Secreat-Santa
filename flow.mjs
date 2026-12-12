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
  await tap("Create for your team");
  const fill = (key, v) => p.locator("input[name=" + key + "]").fill(v);
  await fill("fullName", "Prem");
  await fill("email", "test@example.org");
  await fill("password", "Christmas!123");
  await tap("Create account");
  await fill("company", "Office");
  await fill("title", "Snow");
  await fill("amount", "200");
  for (let i = 1; i <= 3; i++)
    await p.getByLabel("Player " + i + " name").fill("Player " + i);
  await tap("Save exchange");
  await tap("Exchanges");
  await tap("Sign out");
  await fill("email", "test@example.org");
  await fill("password", "Christmas!123");
  await p
    .getByRole("dialog")
    .getByRole("button", { name: "Sign in", exact: true })
    .click();
  await p.getByRole("button", { name: /Snow/ }).click();
  await tap("Draw names");
  await tap("Lock and draw");
  const code = (await p.locator(".code").first().innerText()).replaceAll(
    " ",
    "",
  );
  const link = url + "/#invite=" + code;
  const guest = await page(link);
  await click(guest, "Open my gift");
  await guest.waitForSelector(".track");
  const second = await page(link);
  await click(second, "Open my gift");
  await second
    .getByText(/already|used/i)
    .first()
    .waitFor();
  console.log("Passed admin and private draw");
} finally {
  await browser.close();
}
