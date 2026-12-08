// Password gate for Alfred's Diary.
// Runs at the Vercel edge before any file is served. Unauthenticated
// requests are redirected to /login.html; a valid login sets the
// `ad_auth` cookie (see api/login.js), whose value is
// base64url(HMAC-SHA256(AUTH_SECRET, "ad-diary-auth")).
// The login page and the login endpoint are excluded via the matcher.

export const config = {
  matcher: ["/((?!api/login|login.html).*)"],
};

function base64url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function expectedToken() {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(process.env.AUTH_SECRET || ""),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode("ad-diary-auth")
  );
  return base64url(new Uint8Array(sig));
}

function cookieValue(header, name) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) return part.slice(idx + 1).trim();
  }
  return null;
}

export default async function middleware(request) {
  const token = cookieValue(request.headers.get("cookie"), "ad_auth");
  if (token && token === (await expectedToken())) {
    // Framework-less Vercel project: this header is the "continue" signal.
    return new Response(null, { headers: { "x-middleware-next": "1" } });
  }
  const url = new URL(request.url);
  const login = new URL("/login.html", request.url);
  login.searchParams.set("next", url.pathname + url.search);
  return Response.redirect(login, 307);
}
