/* Without a connection: a page that was opened before opens again, any other says so in the visitor's language,
   at its own address, with its styling, and leads to what works. A page that does not exist leads home from any depth. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path.endsWith("/")) path += "index.html"; else if (!extname(path)) path += ".html";
  const send = (code, body) => { res.writeHead(code, { "content-type": TYPES[extname(path)] || "application/octet-stream" }); res.end(body); };
  try { send(200, await readFile(join(ROOT, path))); }
  catch { path = "404.html"; send(404, await readFile(join(ROOT, path))); }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
try {
  for (const [width, lang, title, word] of [[390, "el", "Δεν έχεις σύνδεση,", "χωρίς ίντερνετ|και χωρίς"], [1440, "de", "Du bist offline,", "auch ohne"]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, locale: lang });
    await ctx.route((url) => url.hostname !== "127.0.0.1", (route) => route.abort());
    const page = await ctx.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(base + "/");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(async () => (await Promise.all(["/offline", "/practice", "/assets/i18n/de.json", "/assets/things/timer.webp"].map((u) => caches.match(u)))).every(Boolean));
    await page.reload();
    await ctx.setOffline(true);
    for (const path of ["/faq", "/tips/active-recall"]) {
      await page.goto(base + path);
      await page.waitForFunction((t) => document.querySelector("h1").innerText.includes(t), title);
      const seen = await page.evaluate(() => ({ at: location.pathname, text: document.querySelector("main").innerText, wide: document.documentElement.scrollWidth - innerWidth,
        styled: getComputedStyle(document.querySelector(".btn")).display, picture: document.querySelector("main img").naturalWidth }));
      assert.equal(seen.at, path, "the address stays, so trying again opens it");
      assert.match(seen.text, new RegExp(word));
      assert.ok(seen.wide <= 0 && seen.styled.includes("flex") && seen.picture > 0, path + ": styled, with its picture: " + JSON.stringify(seen));
    }
    await page.locator("main .btn").first().click();
    await page.waitForURL(base + "/practice");
    assert.ok(await page.locator("#timeChooser").count(), "the timer opens without a connection");
    await page.goto(base + "/faq");
    await ctx.setOffline(false);
    await page.locator("main .btn-ghost").click();
    await page.waitForFunction(() => document.querySelector("details"));
    assert.equal(new URL(page.url()).pathname, "/faq");
    await page.goto(base + "/tips/not-a-page");
    await page.locator(".miss-actions .btn").first().click();
    await page.waitForURL(base + "/");
    assert.deepEqual(errors, []);
    await ctx.close();
  }
  console.log("offline checks passed.");
} finally { await browser.close(); server.close(); }
