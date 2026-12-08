// Login endpoint for Alfred's Diary.
// POST { password } — compares against APP_PASSWORD (env var, stored as a
// Vercel secret) and, on success, sets the `ad_auth` session cookie that
// middleware.js checks. The cookie value is
// base64url(HMAC-SHA256(AUTH_SECRET, "ad-diary-auth")).

const crypto = require("crypto");

function authToken() {
  return crypto
    .createHmac("sha256", process.env.AUTH_SECRET || "")
    .update("ad-diary-auth")
    .digest("base64url");
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  let password = "";
  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    password = String(body.password || "");
  } catch {
    password = "";
  }

  const expected = process.env.APP_PASSWORD || "";
  const given = Buffer.from(password);
  const want = Buffer.from(expected);
  const match =
    expected.length > 0 &&
    given.length === want.length &&
    crypto.timingSafeEqual(given, want);

  if (!match) {
    res.status(401).json({ ok: false, error: "Wrong password" });
    return;
  }

  res.setHeader(
    "Set-Cookie",
    `ad_auth=${authToken()}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`
  );
  res.status(200).json({ ok: true });
};
