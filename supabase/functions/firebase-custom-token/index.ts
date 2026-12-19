import { createClient } from "npm:@supabase/supabase-js@2";

const FIREBASE_PROJECT_ID = "nepsis-d6371";
const FIREBASE_TOKEN_AUDIENCE = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";
const encoder = new TextEncoder();

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToBytes(pem: string): Uint8Array {
  const base64 = pem.replace(/-----BEGIN PRIVATE KEY-----/g, "").replace(/-----END PRIVATE KEY-----/g, "").replace(/\s/g, "");
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function createFirebaseCustomToken(uid: string, serviceAccount: { project_id: string; client_email: string; private_key: string; private_key_id?: string }): Promise<string> {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(serviceAccount.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(encoder.encode(JSON.stringify({ alg: "RS256", typ: "JWT", ...(serviceAccount.private_key_id ? { kid: serviceAccount.private_key_id } : {}) })));
  const payload = base64Url(encoder.encode(JSON.stringify({
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: FIREBASE_TOKEN_AUDIENCE,
    iat: now,
    exp: now + 3600,
    uid,
  })));
  const unsigned = header + "." + payload;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, encoder.encode(unsigned));
  return unsigned + "." + base64Url(new Uint8Array(signature));
}

function response(status: number, body: Record<string, unknown>, origin: string | null, allowed: boolean) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store, max-age=0",
    "pragma": "no-cache",
    "vary": "Origin",
  });
  if (origin && allowed) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-headers", "authorization, apikey, content-type, x-client-info");
    headers.set("access-control-allow-methods", "POST, OPTIONS");
    headers.set("access-control-max-age", "600");
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return true;
  if ((origin === "https://nepsis.dev" || origin === "https://www.nepsis.dev" || origin === "https://nepsis-focus.github.io") || origin === "https://nepsis-site.pages.dev" || origin === "https://nepsis-site.nepsis-corp.workers.dev") return true;
  try {
    const url = new URL(origin);
    if (url.protocol !== "https:") return false;
    return /^[a-z0-9-]+\.nepsis-site\.pages\.dev$/i.test(url.hostname)
      || /^[a-z0-9-]+-nepsis-site\.nepsis-corp\.workers\.dev$/i.test(url.hostname);
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const allowed = isAllowedOrigin(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: allowed && origin ? {
        "access-control-allow-origin": origin,
        "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
        "access-control-allow-methods": "POST, OPTIONS",
        "access-control-max-age": "600",
        "vary": "Origin",
      } : { "vary": "Origin" },
    });
  }
  if (!allowed) return response(403, { error: "origin_not_allowed" }, origin, false);
  if (req.method !== "POST") return response(405, { error: "method_not_allowed" }, origin, allowed);

  const authorization = req.headers.get("authorization") || "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return response(401, { error: "missing_bearer_token" }, origin, allowed);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const legacyAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  let publishableKey = legacyAnonKey;
  try {
    if (publishableKeysRaw) publishableKey = JSON.parse(publishableKeysRaw).default || legacyAnonKey;
  } catch {
    return response(503, { error: "supabase_auth_not_configured" }, origin, allowed);
  }
  if (!supabaseUrl || !publishableKey) return response(503, { error: "supabase_auth_not_configured" }, origin, allowed);

  let serviceAccount: { project_id: string; client_email: string; private_key: string };
  try {
    const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
    if (!raw) return response(503, { error: "firebase_signing_not_configured" }, origin, allowed);
    serviceAccount = JSON.parse(raw);
    if (
      serviceAccount.project_id !== FIREBASE_PROJECT_ID
      || typeof serviceAccount.client_email !== "string"
      || typeof serviceAccount.private_key !== "string"
      || !serviceAccount.private_key.includes("BEGIN PRIVATE KEY")
    ) {
      return response(503, { error: "firebase_signing_not_configured" }, origin, allowed);
    }
  } catch {
    return response(503, { error: "firebase_signing_not_configured" }, origin, allowed);
  }

  try {
    const supabase = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase.auth.getUser(accessToken);
    if (error || !data.user?.id) return response(401, { error: "invalid_supabase_session" }, origin, allowed);

    const token = await createFirebaseCustomToken(data.user.id, serviceAccount);
    return response(200, { token, uid: data.user.id, expiresIn: 3600 }, origin, allowed);
  } catch {
    return response(500, { error: "token_creation_failed" }, origin, allowed);
  }
});
