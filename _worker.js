// Cloudflare Pages advanced-mode Worker.
// Every asset request passes through this file before static delivery.
// Only the minimal sign-in page and its required public dependencies are public.
const PROJECT_ID = "let-subject-lottery-staging";
const ISSUER = "https://securetoken.google.com/" + PROJECT_ID;
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const COOKIE_NAME = "__Host-letlottery_session";
const PUBLIC_PATHS = new Set([
  "/",
  "/login.html",
  "/styles.css",
  "/firebase-init.js",
  "/login-auth.js"
]);

let cachedKeys = null;
let keysFetchedAt = 0;

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
  });
}

function cookieValue(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

function clearCookie() {
  return COOKIE_NAME + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
}

async function getSigningKeys() {
  if (cachedKeys && Date.now() - keysFetchedAt < 50 * 60 * 1000) return cachedKeys;
  const response = await fetch(JWKS_URL, { cf: { cacheTtl: 3000, cacheEverything: true } });
  if (!response.ok) throw new Error("Could not retrieve Firebase signing keys.");
  const data = await response.json();
  cachedKeys = data.keys || [];
  keysFetchedAt = Date.now();
  return cachedKeys;
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

function decodeJsonPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function verifyFirebaseIdToken(token) {
  if (typeof token !== "string" || token.length > 10000) throw new Error("Invalid token.");
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token format.");
  const header = decodeJsonPart(parts[0]);
  const claims = decodeJsonPart(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token signature.");
  if (claims.aud !== PROJECT_ID || claims.iss !== ISSUER) throw new Error("Token is for another Firebase project.");
  const now = Math.floor(Date.now() / 1000);
  if (!claims.sub || typeof claims.sub !== "string" || claims.sub.length > 128) throw new Error("Invalid user.");
  if (!Number.isFinite(claims.exp) || claims.exp <= now) throw new Error("Token expired.");
  if (!Number.isFinite(claims.iat) || claims.iat > now + 60) throw new Error("Invalid token issue time.");
  if (!Number.isFinite(claims.auth_time) || claims.auth_time > now + 60) throw new Error("Invalid authentication time.");

  const keys = await getSigningKeys();
  const jwk = keys.find(key => key.kid === header.kid && key.kty === "RSA" && key.alg === "RS256");
  if (!jwk) {
    cachedKeys = null;
    const refreshed = await getSigningKeys();
    const replacement = refreshed.find(key => key.kid === header.kid && key.kty === "RSA" && key.alg === "RS256");
    if (!replacement) throw new Error("Unknown signing key.");
    return verifySignature(replacement, parts, claims);
  }
  return verifySignature(jwk, parts, claims);
}

async function verifySignature(jwk, parts, claims) {
  const key = await crypto.subtle.importKey(
    "jwk", jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false, ["verify"]
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1])
  );
  if (!valid) throw new Error("Invalid token signature.");
  return claims;
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try { return new URL(origin).host === new URL(request.url).host; }
  catch { return false; }
}

async function serveAsset(request, env, path, isPrivate = false) {
  const url = new URL(request.url);
  url.pathname = path;
  const response = await env.ASSETS.fetch(new Request(url.toString(), request));
  if (!isPrivate) return response;
  const headers = new Headers(response.headers);
  headers.set("cache-control", "private, no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/__auth/session") {
      if (request.method !== "POST" || !sameOrigin(request)) return json({ error: "Not allowed." }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
      try {
        const claims = await verifyFirebaseIdToken(body.idToken);
        const maxAge = Math.max(0, Math.min(3600, claims.exp - Math.floor(Date.now() / 1000)));
        if (!maxAge) return json({ error: "Sign-in expired. Please sign in again." }, 401);
        return json({ ok: true }, 200, {
          "set-cookie": COOKIE_NAME + "=" + body.idToken + "; Path=/; Max-Age=" + maxAge + "; HttpOnly; Secure; SameSite=Lax"
        });
      } catch {
        return json({ error: "We could not verify your sign-in. Please sign in again." }, 401);
      }
    }

    if (path === "/__auth/logout") {
      if (request.method !== "POST" || !sameOrigin(request)) return json({ error: "Not allowed." }, 403);
      return json({ ok: true }, 200, { "set-cookie": clearCookie() });
    }

    if (path === "/") {
      // Always render the public sign-in shell at the root.
      // The Firebase client on login.html restores any existing signed-in
      // user and establishes the Worker session before navigating to /app.
      // Avoid server-side root-to-app redirects, which can loop when the
      // browser's Firebase state and the HttpOnly Worker cookie are briefly
      // out of sync.
      return serveAsset(request, env, "/login.html");
    }

    if (path === "/app" || path === "/app/") {
      const token = cookieValue(request, COOKIE_NAME);
      try {
        if (!token) throw new Error("No session.");
        await verifyFirebaseIdToken(token);
        return serveAsset(request, env, "/index.html", true);
      } catch {
        return new Response(null, { status: 302, headers: { location: "/", "set-cookie": clearCookie(), "cache-control": "no-store" } });
      }
    }

    // All other paths are private by default. This includes HTML, scripts,
    // question banks, reviewer files, images, manifests, and source maps.
    if (!PUBLIC_PATHS.has(path)) {
      const token = cookieValue(request, COOKIE_NAME);
      try {
        if (!token) throw new Error("No session.");
        await verifyFirebaseIdToken(token);
      } catch {
        if (request.method === "GET" && (request.headers.get("Accept") || "").includes("text/html")) {
          return new Response(null, { status: 302, headers: { location: "/", "set-cookie": clearCookie(), "cache-control": "no-store" } });
        }
        return new Response("Authentication required.", { status: 401, headers: { "cache-control": "no-store" } });
      }
    }

    const response = await env.ASSETS.fetch(request);
    if (PUBLIC_PATHS.has(path)) return response;
    const headers = new Headers(response.headers);
    headers.set("cache-control", "private, no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
};
