const ALLOWED_ORIGINS = new Set([
  "https://nepsis.dev",
  "https://www.nepsis.dev",
  "https://nepsis-focus.github.io",
  "https://nepsis-site.pages.dev",
  "https://nepsis-site.nepsis-corp.workers.dev",
  "https://feature-enable-student-porta.nepsis-site.pages.dev",
]);

const ALLOWED_UNIVERSITIES = new Set([
  "aspete", "auth", "aua", "duth", "ihu", "ntua", "uoa", "hmu",
  "ionio", "aueb", "aegean", "uniwa", "uowm", "uoi", "uoc",
  "upatras", "unipi", "uop", "panteion", "tuc", "teiwest", "hua"
]);

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status: status,
    headers: Object.assign({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }, headers || {})
  });
}

// GET /health on the Render service does not start with /api/, so the shared
// secret filter ignores it and no university is contacted. A non-2xx answer
// still means the free instance handled a request and will not spin down.
const UPSTREAM_WARMUP_PATH = "/health";

async function warmUpstream(env) {
  try {
    if (!env || !env.API_ORIGIN) return;
    const apiOrigin = new URL(env.API_ORIGIN);
    if (apiOrigin.protocol !== "https:" || apiOrigin.username || apiOrigin.password) return;
    const response = await fetch(new URL(UPSTREAM_WARMUP_PATH, apiOrigin).toString(), {
      method: "GET",
      redirect: "manual",
      headers: { "Accept": "application/json", "User-Agent": "nepsis-student-proxy-warmup" }
    });
    if (response.body) await response.body.cancel();
  } catch (error) {
    // The cron must not fail or retry. A cold Render boot can outlive one ping.
  }
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(warmUpstream(env));
  },

  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.has(origin)) {
      return json({ error: "origin_not_allowed" }, 403);
    }

    const headers = corsHeaders(origin);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: headers });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        configured: Boolean(
          env.API_ORIGIN &&
          env.API_PROXY_SECRET &&
          env.API_PROXY_SECRET.length >= 32 &&
          env.STUDENT_PORTAL_LIMITER
        )
      }, 200, headers);
    }

    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, headers);
    }

    const match = url.pathname.match(/^\/api\/student\/([a-z0-9-]{2,32})$/);
    if (!match || !ALLOWED_UNIVERSITIES.has(match[1])) {
      return json({ error: "institution_not_supported" }, 404, headers);
    }

    if (!(request.headers.get("Content-Type") || "").toLowerCase().includes("application/json")) {
      return json({ error: "json_required" }, 415, headers);
    }

    let rawBody;
    try {
      rawBody = await request.text();
    } catch (error) {
      return json({ error: "invalid_body" }, 400, headers);
    }
    if (rawBody.length > 16384) return json({ error: "request_too_large" }, 413, headers);

    let credentials;
    try {
      credentials = JSON.parse(rawBody);
    } catch (error) {
      return json({ error: "invalid_json" }, 400, headers);
    }

    if (!credentials || typeof credentials.username !== "string" ||
        typeof credentials.password !== "string" ||
        !credentials.username.trim() || !credentials.password ||
        credentials.username.length > 160 || credentials.password.length > 256) {
      return json({ error: "invalid_credentials_shape" }, 400, headers);
    }

    if (!env.STUDENT_PORTAL_LIMITER) {
      return json({ error: "rate_limiter_not_configured" }, 503, headers);
    }

    const clientIp = request.headers.get("CF-Connecting-IP");
    if (!clientIp) {
      return json({ error: "client_ip_unavailable" }, 503, headers);
    }

    const rateLimit = await env.STUDENT_PORTAL_LIMITER.limit({
      key: "student-portal:" + clientIp
    });
    if (!rateLimit.success) {
      return json({ error: "rate_limited" }, 429, Object.assign({}, headers, {
        "Retry-After": "60"
      }));
    }

    if (!env.API_PROXY_SECRET || env.API_PROXY_SECRET.length < 32) {
      return json({ error: "proxy_secret_not_configured" }, 503, headers);
    }

    let apiOrigin;
    try {
      apiOrigin = new URL(env.API_ORIGIN);
      if (apiOrigin.protocol !== "https:" || apiOrigin.username || apiOrigin.password) {
        throw new Error("invalid_api_origin");
      }
    } catch (error) {
      return json({ error: "upstream_not_configured" }, 503, headers);
    }

    const upstreamUrl = new URL("/api/student/" + match[1], apiOrigin);
    let upstream;
    try {
      upstream = await fetch(upstreamUrl.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          // Server-to-server call: no browser Origin, so the API's CORS list
          // does not need every site host. The proxy secret is the gate.
          "X-Nepsis-Proxy-Secret": env.API_PROXY_SECRET
        },
        body: JSON.stringify({
          username: credentials.username.trim(),
          password: credentials.password
        }),
        redirect: "manual"
      });
    } catch (error) {
      return json({ error: "upstream_unavailable" }, 502, headers);
    }

    const responseHeaders = new Headers(headers);
    responseHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "application/json; charset=utf-8");
    responseHeaders.set("X-Content-Type-Options", "nosniff");
    responseHeaders.set("Referrer-Policy", "no-referrer");
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders
    });
  }
};