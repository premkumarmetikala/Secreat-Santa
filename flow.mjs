import { chromium } from "playwright";
let browser = await chromium.launch({});
const url = "http://127.0.0.1:3222";
async function page(link = url) {
  let p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(22000);
  await p.goto(link);
  return p;
}
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
try {
  let h = await page();
  for (const width of [1360, 375]) {
    await h.setViewportSize({ width, height: 812 });
    for (const n of [0, 62, 110, 150, 191, 0]) {
      await h.evaluate(
        (n) =>
          scrollTo(
            0,
            ((document.documentElement.scrollHeight - innerHeight) * n) / 191,
          ),
        n,
      );
      await h.waitForFunction(
        (n) => Number(document.querySelector("canvas").dataset.frame) === n,
        n,
      );
      console.log(
        width,
        n,
        await h.locator(".storyTitle[aria-hidden=false]").innerText(),
      );
      if (
        await h.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        throw Error("Overflow");
    }
  }
  await click(h, "Scroll");
  await h.waitForFunction(
    () => document.querySelector("canvas").dataset.frame === "60",
  );
  await h.keyboard.press("End");
  await click(h, "Host an exchange");
  for (let [k, v] of Object.entries({
    title: "Workshop",
    name: "Prem",
    amount: "850",
  }))
    await h.fill("[name=" + k + "]", v);
  let created;
  await h.route(
    "**/config",
    (route) => route.fulfill({ status: 200, body: "" }),
    { times: 1 },
  );
  await h.route(
    "**/api",
    async (route) => {
      const response = await route.fetch();
      created = (await response.json()).code;
      await route.fulfill({ status: 200, body: "" });
    },
    { times: 1 },
  );
  await click(h, "Create exchange");
  let code = (await h.locator(".invite button").first().innerText()).trim();
  if (!created || created !== code)
    throw Error("Lost response produced a duplicate");
  console.log("Empty config and lost creation response recovered", code);
  for (let name of ["Mia", "Tara"]) {
    let j = await page(url + "/#code=" + code);
    await j.fill("[name=name]", name);
    await click(j, "Join exchange");
    await j.waitForSelector(".people");
  }
  await click(h, "Draw names");
  await click(h, "Unwrap your gift");
  await h.waitForSelector(".track");
  let match = await h.locator("h2").innerText();
  await click(h, "1 Purchased");
  await h.reload();
  await h.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await click(h, "My games");
  await click(h, "Workshop");
  await click(h, "Open my gift");
  await click(h, "Unwrap your gift");
  await h.waitForSelector(".track");
  if (match !== (await h.locator("h2").innerText())) throw Error("Changed");
  console.log("3 browsers, draw, reload and reveal passed");
  let d = await page("file://" + process.cwd() + "/dist/index.html");
  await d.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await click(d, "Start a sample game");
  for (let s of [
    "Draw names",
    "Unwrap your gift",
    "See the finale",
    "Unwrap your gift",
    "Return home",
  ])
    await click(d, s);
  console.log("Offline demo passed");
} finally {
  await browser.close();
}
