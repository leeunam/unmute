import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox"],
});
const out = process.env.PAINEL_PRINTS || "/tmp/desenrola-telas";
await mkdir(out, { recursive: true });
try {
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width, height });
    page.setDefaultTimeout(12000);
    page.on("response", async (r) => {
      if (r.url().endsWith("/api/campo") && r.status() >= 400)
        console.error("Resposta do painel", r.status(), await r.text());
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const find = async (selector) => {
      await page.waitForSelector(selector, { visible: true });
      return selector;
    };
    const click = async (selector) => page.click(await find(selector));
    const fits = async () =>
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        "Página com rolagem horizontal",
      );
    await page.goto((process.env.BASE_URL || "http://127.0.0.1:3000") + "/painel");
    await find("[data-act=demoP]");
    await fits();
    await click("[data-act=demoP]");
    await click("[data-act=exemplo]");
    await find("[data-act=aprovar]");
    await fits();
    await page.screenshot({ path: `${out}/produtor-${width}.png`, fullPage: true });
    assert.equal(await page.$$eval("[data-act=aprovar]", (xs) => xs.length), 1);
    await click("[data-act=aprovar]");
    await click("dialog button[value=ok]");
    await page.waitForFunction(() => document.body.textContent.includes("Decisão registrada"));
    await click("[data-act=buscarPedido]");
    await click("[data-act=salvarLead]");
    await page.waitForFunction(() => document.querySelector("#notice").textContent.includes("salvo"));
    await click("[data-tab=contatos]");
    await page.waitForFunction(() =>
      document.querySelector("#content").textContent.includes("Revenda Exemplo Norte (fictícia)"),
    );
    await click("[data-act=trocar]");
    await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Minha cooperativa");
    assert.ok(
      await page.evaluate(() => document.querySelector("#content").textContent.includes("1 cotação(ões)")),
    );
    await fits();
    await page.screenshot({ path: `${out}/cooperativa-${width}.png`, fullPage: true });
    await page.reload();
    await find("[data-act=convidar]");
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`Perfis e aprovação testados em ${width} × ${height}.`);
  }
} finally {
  await browser.close();
}
