import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { appendFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";

export const PAGES = ["index", "practice", "exams", "panellinies", "library", "diary", "my-nepsis", "break", "reset", "focus-zone", "premium", "faq"];
export const SIZES = { mobile: { width: 375, height: 812 }, desktop: { width: 1280, height: 800 } };
export const chrome = process.env.CHROME_PATH || undefined;

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml",
  ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".txt": "text/plain", ".xml": "application/xml" };

/* The folder as nepsis.dev serves it: /practice is practice.html. */
export function serve(root) {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^(\.\.[/\\])+/, "");
    const tries = path.endsWith("/") ? [path + "index.html"] : extname(path) ? [path] : [path + ".html", path + "/index.html"];
    for (const file of tries) {
      try {
        const body = await readFile(join(root, file));
        response.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream" });
        return response.end(body);
      } catch {}
    }
    response.writeHead(404).end();
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

/* Runs work on every item, a few at a time. */
export async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); }));
}

export function report(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
}

/* The planner as someone finds it after a few days, so its lists are looked at too and not only the empty page. */
export function samplePlan() {
  const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  if (location.pathname === "/exams") localStorage.setItem("nepsis-planner-v1", JSON.stringify({
    subjects: [{ name: "Βιολογία", date: day(24), topics: [{ name: "Μίτωση", done: false }, { name: "Κύτταρο", done: true }] }],
    revisions: [{ name: "Μίτωση", next: day(-1), step: 0, mastered: false }, { name: "Κύτταρο", next: day(5), step: 1, mastered: false }] }));
}
