#!/usr/bin/env node
/* Nepsis pre-publish audit (2026-12-17, saved-collection 3/5).
 *
 * Μόνιμος έλεγχος πριν από κάθε δημοσίευση άρθρου/σελίδας, μέσα στους
 * 4 ελέγχους (AGENTS.md). Συμπληρώνει — δεν αντικαθιστά — το
 * static-link-audit.test.mjs (σχετικά links/assets) και τα guardrails.
 *
 * Ελέγχει, χωρίς εξωτερικά εργαλεία/συνδρομές (μόνο Node):
 *  1. Broken εσωτερικά links: href/src/srcset/poster/action, anchors
 *     (#id που δεν υπάρχει στη σελίδα-στόχο), διπλά id, sitemap.xml
 *     URLs που δεν αντιστοιχούν σε αρχείο.
 *  2. Alt text: <img> χωρίς alt = σφάλμα· κενό alt χωρίς
 *     aria-hidden/role="presentation" = προειδοποίηση. Ίδιος έλεγχος
 *     για <img> που χτίζονται σε JS templates (assets/js).
 *  3. Ορθογραφία/τυπογραφία (heuristics, EL+EN): placeholder κείμενο,
 *     γνωστά συχνά λάθη, διπλή λέξη στο ίδιο κείμενο, κενό πριν από
 *     στίξη, έλλειψη κενού μετά από κόμμα/τελεία, διπλή τελεία.
 *     Δεν υπάρχει δωρεάν ελληνικό λεξικό στο CI, οπότε αυτό πιάνει τα
 *     μηχανικά λάθη· η τελική ανάγνωση μένει ανθρώπινη (docs).
 *  4. Βασικά meta σε πραγματικές σελίδες: <title>, meta description,
 *     lang. Redirect stubs (noindex + refresh) και το Google
 *     verification αρχείο εξαιρούνται.
 *
 * Εξωτερικά links ΔΕΝ χτυπιούνται από προεπιλογή (offline, σταθερό CI).
 * Με --external γίνεται HEAD/GET έλεγχος και τα προβλήματα είναι
 * προειδοποιήσεις, ποτέ κόκκινο CI από ξένο site που έπεσε.
 *
 * Χρήση:
 *   node scripts/pre-publish-audit.mjs            # όλο το site
 *   node scripts/pre-publish-audit.mjs tips/      # μόνο ένας φάκελος
 *   node scripts/pre-publish-audit.mjs --json     # για αναφορές
 *   node scripts/pre-publish-audit.mjs --external # + εξωτερικά links
 * Exit 1 μόνο σε σφάλματα (errors), όχι σε προειδοποιήσεις.
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, resolve, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* Anchors που δημιουργεί το JS στο runtime, όχι το HTML.
   practice.html: οι κάρτες σταδίων παίρνουν id="stage-<λεπτά>"
   (assets/js/pages/practice-1.js, card.id = "stage-" + s.min). */
const DYNAMIC_ANCHORS = [
  { page: "practice.html", pattern: /^stage-\d+$/ }
];

/* Διπλή λέξη που είναι σωστή στα ελληνικά/στο Nepsis. */
const REPEAT_OK = new Set(["βήμα", "σιγά", "λίγο", "νεpsis", "nepsis", "in"]);

/* Συχνά λάθη EL/EN — μόνο αδιαμφισβήτητα, για να μην φωνάζει άδικα. */
const TYPOS = new Map(Object.entries({
  "διαχείρησ": "διαχείρισ",
  "εγγραφήτε": "εγγραφείτε",
  "πληροφορείες": "πληροφορίες",
  "ξεχασα": "ξέχασα (τόνος)",
  "teh": "the",
  "recieve": "receive",
  "seperate": "separate",
  "occured": "occurred",
  "notifcation": "notification",
  "subscibe": "subscribe",
  "newletter": "newsletter",
  "foucs": "focus"
}));

const PLACEHOLDERS = /\b(lorem ipsum|todo|fixme|xxx+|placeholder text|κείμενο-δείγμα)\b/i;
const SKIP_URL = /^(https?:|\/\/|mailto:|tel:|data:|javascript:|blob:|$)/i;

export function isRedirectStub(html) {
  return /http-equiv="refresh"/i.test(html) && /name="robots"[^>]*noindex/i.test(html);
}

export function extractIds(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
}

/* Κείμενο που βλέπει ο χρήστης: text nodes + data-el/data-en/title/
   alt/aria-label/placeholder. Χωρίς script/style. */
export function visibleTexts(html) {
  const clean = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const decode = t => t
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&amp;/g, "&");
  const texts = [];
  for (const m of clean.matchAll(/>([^<]+)</g)) {
    const t = decode(m[1]).replace(/\s+/g, " ").trim();
    if (t) texts.push(t);
  }
  for (const m of clean.matchAll(/\b(?:data-el|data-en|title|alt|aria-label|placeholder)="([^"]+)"/g)) {
    texts.push(decode(m[1]).trim());
  }
  return texts;
}

export function spellingIssues(text) {
  const issues = [];
  if (PLACEHOLDERS.test(text)) issues.push(`placeholder κείμενο: «${text.slice(0, 60)}»`);
  const allCaps = text === text.toUpperCase() && /\p{L}/u.test(text);
  for (const [wrong, right] of allCaps ? [] : TYPOS) {
    if (new RegExp(`(?<![\\p{L}])${wrong}(?![\\p{L}])`, "iu").test(text)) {
      issues.push(`πιθανό ορθογραφικό «${wrong}» → «${right}»`);
    }
  }
  const repeat = text.match(/(?<![\p{L}-])(\p{L}{2,})\s+\1(?![\p{L}])/iu);
  if (repeat && !REPEAT_OK.has(repeat[1].toLowerCase())) {
    issues.push(`διπλή λέξη «${repeat[1]} ${repeat[1]}»`);
  }
  if (/\p{L}\s+[,.;:!?]/u.test(text)) issues.push("κενό πριν από σημείο στίξης");
  if (/[,;]\p{L}/u.test(text.replace(/ό,τι|ο,τι/gi, "ότι"))) issues.push("λείπει κενό μετά από κόμμα/άνω τελεία");
  if (/(?<!\.)\.\.(?!\.)/.test(text)) issues.push("διπλή τελεία «..»");
  return issues;
}

export function imgAltIssues(markup, source) {
  const issues = [];
  for (const m of markup.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const alt = tag.match(/\balt="([^"]*)"/i) || tag.match(/\balt='([^']*)'/i);
    if (!alt) {
      /* JS template που κολλάει alt σε επόμενο κομμάτι string:
         '<img ... src="' + x + '" alt="' — το alt υπάρχει στο ίδιο
         statement, απλώς όχι στο ίδιο <...> κομμάτι. */
      const after = markup.slice(m.index, m.index + 400);
      if (source.endsWith(".js") && /alt=\\?["']/.test(after.split(";")[0])) continue;
      issues.push({ level: "error", message: `<img> χωρίς alt: ${tag.slice(0, 100)}` });
    } else if (!alt[1].trim() && !/assets\/things\//.test(tag) && !/aria-hidden="true"|role="(presentation|none)"/i.test(tag)) {
      issues.push({ level: "warning", message: `<img> με κενό alt χωρίς aria-hidden: ${tag.slice(0, 100)}` });
    }
  }
  return issues;
}

async function walk(dir, exts, out = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, exts, out);
    else if (exts.includes(extname(entry.name))) out.push(full);
  }
  return out;
}

async function exists(path) {
  try { await stat(path); return true; } catch { return false; }
}

export async function auditSite(root = repoRoot, scope = null) {
  const errors = [];
  const warnings = [];
  const external = new Set();
  const startDir = scope ? resolve(root, scope) : root;
  const pages = await walk(startDir, [".html"]);
  const allPages = scope ? await walk(root, [".html"]) : pages;

  /* ids ανά σελίδα (όλο το site, για anchors προς άλλες σελίδες) */
  const idsByPage = new Map();
  const htmlByPage = new Map();
  for (const page of allPages) {
    const html = await readFile(page, "utf8");
    htmlByPage.set(page, html);
    idsByPage.set(page, new Set(extractIds(html)));
  }

  for (const page of pages) {
    const rel = relative(root, page);
    const html = htmlByPage.get(page);
    if (/^google[0-9a-f]+\.html$/.test(rel)) continue; // verification αρχείο
    const stub = isRedirectStub(html);
    const markup = html.replace(/<script[\s\S]*?<\/script>/gi, "");

    /* διπλά id */
    const seen = new Set();
    for (const id of extractIds(markup)) {
      if (seen.has(id)) errors.push(`${rel}: διπλό id="${id}"`);
      seen.add(id);
    }

    /* meta (όχι σε redirect stubs — εκεί δεν χρειάζονται) */
    if (!stub) {
      if (!/<title[^>]*>[^<]+<\/title>/i.test(html)) errors.push(`${rel}: λείπει <title>`);
      const noindex = /name="robots"[^>]*noindex/i.test(html);
      if (!noindex && !/name="description"[^>]*content="[^"]+"/i.test(html)) {
        errors.push(`${rel}: λείπει meta description`);
      }
      if (!/<html[^>]+lang="[a-z-]+"/i.test(html)) errors.push(`${rel}: λείπει lang στο <html>`);
    }

    /* links / assets / anchors */
    const refs = [];
    for (const m of markup.matchAll(/\b(?:href|src|poster|action)="([^"]*)"/g)) refs.push(m[1]);
    for (const m of markup.matchAll(/\bsrcset="([^"]*)"/g)) {
      for (const part of m[1].split(",")) refs.push(part.trim().split(/\s+/)[0]);
    }
    for (const rawRef of refs) {
      const raw = (rawRef || "").trim();
      if (!raw) continue;
      if (/^https?:\/\//i.test(raw)) { external.add(raw.split("#")[0]); continue; }
      if (SKIP_URL.test(raw) && !raw.startsWith("#")) continue;
      const [targetPart, frag] = raw.split("#");
      const targetClean = targetPart.split("?")[0];
      let targetPage = page;
      if (targetClean) {
        /* Οι σελίδες 404 και offline εμφανίζονται σε οποιοδήποτε βάθος, άρα μόνο αυτές ξεκινούν από τη ρίζα. */
        const fromRoot = targetClean.startsWith("/");
        if (fromRoot && rel !== "404.html" && rel !== "offline.html") {
          errors.push(`${rel}: root-absolute path "${raw}" (σπάει στο /nepsis-site/)`);
          continue;
        }
        targetPage = fromRoot ? join(root, decodeURI(targetClean)) : resolve(dirname(page), decodeURI(targetClean));
        if (targetClean.endsWith("/")) targetPage = join(targetPage, "index.html");
        if (!(await exists(targetPage))) {
          /* καθαρό URL χωρίς .html → δοκίμασε .html και /index.html */
          if (await exists(targetPage + ".html")) targetPage += ".html";
          else if (await exists(join(targetPage, "index.html"))) targetPage = join(targetPage, "index.html");
          else { errors.push(`${rel}: broken link "${raw}"`); continue; }
        }
      }
      if (frag && targetPage.endsWith(".html")) {
        const ids = idsByPage.get(targetPage);
        const dynamic = DYNAMIC_ANCHORS.some(d =>
          relative(root, targetPage) === d.page && d.pattern.test(frag));
        if (ids && !ids.has(decodeURI(frag)) && !dynamic) {
          errors.push(`${rel}: anchor "#${frag}" δεν υπάρχει στο ${relative(root, targetPage)}`);
        }
      }
    }

    /* alt + ορθογραφία */
    for (const issue of imgAltIssues(markup, rel)) {
      (issue.level === "error" ? errors : warnings).push(`${rel}: ${issue.message}`);
    }
    if (!stub) {
      const reported = new Set();
      for (const text of visibleTexts(html)) {
        for (const issue of spellingIssues(text)) {
          const key = issue;
          if (!reported.has(key)) { reported.add(key); warnings.push(`${rel}: ${issue}`); }
        }
      }
    }
  }

  /* <img> σε JS templates */
  if (!scope) {
    for (const jsFile of await walk(join(root, "assets/js"), [".js"])) {
      const rel = relative(root, jsFile);
      if (rel.endsWith("qrcode.js")) continue; // vendor βιβλιοθήκη
      const code = await readFile(jsFile, "utf8");
      for (const issue of imgAltIssues(code, rel)) {
        (issue.level === "error" ? errors : warnings).push(`${rel}: ${issue.message}`);
      }
    }

    /* sitemap.xml → αρχεία που υπάρχουν */
    const sitemapPath = join(root, "sitemap.xml");
    if (await exists(sitemapPath)) {
      const sitemap = await readFile(sitemapPath, "utf8");
      for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        const path = new URL(m[1]).pathname.replace(/^\/nepsis-site\//, "");
        const file = path === "" || path.endsWith("/")
          ? join(root, path, "index.html") : join(root, path);
        if (!(await exists(file))) errors.push(`sitemap.xml: το ${m[1]} δεν αντιστοιχεί σε αρχείο`);
      }
    }
  }

  return { errors, warnings, external: [...external], pages: pages.length };
}

async function checkExternal(urls) {
  const warnings = [];
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: "HEAD", redirect: "follow",
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "Nepsis pre-publish audit" }
      });
      if (res.status >= 400 && res.status !== 405 && res.status !== 403) {
        warnings.push(`εξωτερικό link ${res.status}: ${url}`);
      }
    } catch {
      warnings.push(`εξωτερικό link δεν απάντησε: ${url}`);
    }
  }
  return warnings;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const scope = args.find(a => !a.startsWith("--")) || null;
  const result = await auditSite(repoRoot, scope);
  if (args.includes("--external")) {
    result.warnings.push(...await checkExternal(result.external));
  }
  if (args.includes("--json")) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Pre-publish audit: ${result.pages} σελίδες, ${result.external.length} εξωτερικά links (δεν χτυπήθηκαν χωρίς --external).`);
    for (const e of result.errors) console.log(`  ΣΦΑΛΜΑ  ${e}`);
    for (const w of result.warnings) console.log(`  σημείωση ${w}`);
    console.log(result.errors.length
      ? `ΚΟΚΚΙΝΟ: ${result.errors.length} σφάλματα, ${result.warnings.length} σημειώσεις. Δεν δημοσιεύεται πριν διορθωθούν.`
      : `ΠΡΑΣΙΝΟ: κανένα σφάλμα, ${result.warnings.length} σημειώσεις για ανθρώπινη ανάγνωση.`);
  }
  process.exit(result.errors.length ? 1 : 0);
}
