import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch(
  process.env.TEST_CHROME ? { executablePath: process.env.TEST_CHROME } : {},
);
try {
  const p = await browser.newPage({
    viewport: { width: 375, height: 812 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", console.error);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("file://" + process.cwd() + "/dist/index.html");
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await click("Play with friends");
  const names = ["Prem", "Mia", "Ravi"];
  await p.fill("textarea", "Prem, Mia, Prem");
  await click("Draw names");
  await p.getByText(/Use distinct names/).waitFor();
  await p.fill("textarea", names.join(", "));
  await click("Draw names");
  let targets = [];
  for (let name of names) {
    await p.getByText("Pass to " + name).waitFor();
    await click("Reveal my match");
    let recipient = await p.locator("h3").innerText();
    assert(names.includes(recipient) && name !== recipient);
    targets.push(recipient);
    await click(targets.length === 3 ? "Hide and finish" : "Hide and pass");
    assert.equal(await p.getByText(recipient, { exact: true }).count(), 0);
  }
  assert.equal(new Set(targets).size, 3);
  await click("Finish");
  console.log("Offline Play with friends passed");
} finally {
  await browser.close();
}
