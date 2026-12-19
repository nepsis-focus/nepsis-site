// Nepsis Google Wallet Generic pass issuer.
// Secrets live ONLY as Supabase Edge Function secrets (server-side):
//   GOOGLE_WALLET_ISSUER_ID
//   GOOGLE_WALLET_SERVICE_ACCOUNT_JSON  (full service-account JSON)
// Never put the key in git, the static site, or chat. Without the
// secrets this returns 503 not_configured and the card page says so
// honestly instead of pretending a pass was added.

const encoder = new TextEncoder();
const ALLOWED_ORIGINS = new Set([
  "https://nepsis.dev",
  "https://www.nepsis.dev",
  "https://nepsis-focus.github.io",
  "https://nepsis-site.pages.dev",
  "https://nepsis-site.nepsis-corp.workers.dev",
]);
const CARD_BASE = "https://nepsis.dev/card.html";
const LOGO_URL = "https://nepsis.dev/icons/icon-512.png";

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  // Cloudflare Pages / Workers preview hosts for this project only.
  return /^https:\/\/[a-z0-9-]+\.nepsis-site\.pages\.dev$/.test(origin) ||
    /^https:\/\/[a-z0-9-]+-nepsis-site\.nepsis-corp\.workers\.dev$/.test(origin);
}

function respond(status: number, body: Record<string, unknown>, origin: string | null) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "vary": "Origin",
  });
  if (origin && isAllowedOrigin(origin)) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-headers", "content-type");
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("access-control-max-age", "600");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToBytes(pem: string): Uint8Array {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

// Best-effort per-instance rate limit (each isolate resets; enough to
// stop a single client hammering pass issuance).
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 30;
}

function cleanStat(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.floor(n);
}

async function stableObjectSuffix(seed: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(seed));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return respond(204, {}, origin);
  if (req.method !== "POST") return respond(405, { error: "method_not_allowed" }, origin);
  if (!isAllowedOrigin(origin)) return respond(403, { error: "origin_not_allowed" }, origin);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) return respond(429, { error: "rate_limited" }, origin);

  const issuerId = Deno.env.get("GOOGLE_WALLET_ISSUER_ID") || "";
  const serviceAccountJson = Deno.env.get("GOOGLE_WALLET_SERVICE_ACCOUNT_JSON") || "";
  if (!/^\d+$/.test(issuerId) || !serviceAccountJson) {
    return respond(503, { error: "not_configured" }, origin);
  }
  let serviceAccount: { client_email?: string; private_key?: string; private_key_id?: string };
  try {
    serviceAccount = JSON.parse(serviceAccountJson);
  } catch {
    return respond(503, { error: "not_configured" }, origin);
  }
  if (!serviceAccount.client_email || !serviceAccount.private_key) {
    return respond(503, { error: "not_configured" }, origin);
  }

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return respond(400, { error: "bad_json" }, origin);
  }
  const lang = input.lang === "en" ? "en" : "el";
  const name = String(input.name || "").trim().slice(0, 40) || "Nepsis";
  const streak = cleanStat(input.streak);
  const minutes = cleanStat(input.minutes);
  const sessions = cleanStat(input.sessions);

  // QR target is built server-side: only a Nepsis card URL, only the
  // stats the user left switched on.
  const cardUrl = new URL(CARD_BASE);
  cardUrl.searchParams.set("n", name);
  if (streak !== null) cardUrl.searchParams.set("s", String(streak));
  if (minutes !== null) cardUrl.searchParams.set("m", String(minutes));
  if (sessions !== null) cardUrl.searchParams.set("t", String(sessions));

  const parts: string[] = [];
  if (streak !== null) parts.push(lang === "en" ? `${streak} day streak` : `${streak} μέρες σερί`);
  if (minutes !== null) parts.push(lang === "en" ? `${minutes} focus minutes` : `${minutes} λεπτά εστίασης`);
  if (sessions !== null) parts.push(lang === "en" ? `${sessions} sessions` : `${sessions} συνεδρίες`);
  const subheader = parts.join(" · ") || (lang === "en" ? "One thing at a time" : "Ένα πράγμα κάθε φορά");

  const classId = `${issuerId}.nepsis_focus_card`;
  const objectId = `${issuerId}.nepsis_${await stableObjectSuffix(cardUrl.toString())}`;
  const localized = (value: string) => ({ defaultValue: { language: lang, value } });

  const claims = {
    iss: serviceAccount.client_email,
    aud: "google",
    typ: "savetowallet",
    iat: Math.floor(Date.now() / 1000),
    origins: origin ? [origin] : [],
    payload: {
      genericClasses: [{
        id: classId,
        issuerName: "Nepsis",
        reviewStatus: "UNDER_REVIEW",
      }],
      genericObjects: [{
        id: objectId,
        classId,
        state: "ACTIVE",
        logo: { sourceUri: { uri: LOGO_URL }, contentDescription: localized("Nepsis") },
        cardTitle: localized("Nepsis"),
        subheader: localized(subheader),
        header: localized(name),
        barcode: { type: "QR_CODE", value: cardUrl.toString() },
        hexBackgroundColor: "#BB4D00",
      }],
    },
  };

  try {
    const key = await crypto.subtle.importKey(
      "pkcs8",
      pemToBytes(serviceAccount.private_key),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const header = base64Url(encoder.encode(JSON.stringify({
      alg: "RS256",
      typ: "JWT",
      ...(serviceAccount.private_key_id ? { kid: serviceAccount.private_key_id } : {}),
    })));
    const payload = base64Url(encoder.encode(JSON.stringify(claims)));
    const unsigned = `${header}.${payload}`;
    const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned));
    const jwt = `${unsigned}.${base64Url(new Uint8Array(signature))}`;
    return respond(200, { saveUrl: `https://pay.google.com/gp/v/save/${jwt}` }, origin);
  } catch {
    return respond(502, { error: "signing_failed" }, origin);
  }
});
