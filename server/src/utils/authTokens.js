import crypto from "node:crypto";

export const ACCESS_COOKIE = "carelink_access";
export const REFRESH_COOKIE = "carelink_refresh";

const DEFAULT_ACCESS_TTL_MS = 15 * 60 * 1000;
const DEFAULT_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function parseDurationMs(value, fallbackMs) {
  if (value == null || String(value).trim() === "") return fallbackMs;

  const match = String(value)
    .trim()
    .match(/^(\d+(?:\.\d+)?)\s*([smhdw]?)$/i);
  if (!match) return fallbackMs;

  const amount = Number(match[1]);
  const unit = (match[2] || "s").toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
  };

  return Math.round(amount * multipliers[unit]);
}

export function getAccessTtlMs() {
  return parseDurationMs(process.env.ACCESS_TOKEN_TTL, DEFAULT_ACCESS_TTL_MS);
}

export function getRefreshTtlMs() {
  return parseDurationMs(
    process.env.REFRESH_TOKEN_TTL,
    DEFAULT_REFRESH_TTL_MS
  );
}

export function baseCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  const options = {
    httpOnly: true,
    sameSite: isProduction ? "none" : "lax",
    secure: isProduction,
    path: "/",
  };

  if (process.env.COOKIE_DOMAIN) {
    options.domain = process.env.COOKIE_DOMAIN;
  }

  return options;
}

export function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie(ACCESS_COOKIE, accessToken, {
    ...baseCookieOptions(),
    maxAge: getAccessTtlMs(),
  });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...baseCookieOptions(),
    maxAge: getRefreshTtlMs(),
  });
}

export function clearAuthCookies(res) {
  const options = baseCookieOptions();
  res.clearCookie(ACCESS_COOKIE, options);
  res.clearCookie(REFRESH_COOKIE, options);
}
