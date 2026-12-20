import jwt from "jsonwebtoken";

const ACCESS_COOKIE = "carelink_access";

export function requireAuth(req, res, next) {
  const cookieToken = req.cookies?.[ACCESS_COOKIE];
  const [scheme, bearerToken] = (req.headers.authorization || "").split(" ");
  const headerToken = scheme === "Bearer" && bearerToken ? bearerToken : null;

  const candidates = [cookieToken, headerToken].filter(Boolean);

  if (candidates.length === 0) {
    return res.status(401).json({ error: "Authentication required" });
  }

  for (const token of candidates) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = {
        id: payload.id,
        role: payload.role,
        name: payload.name,
        email: payload.email,
      };
      return next();
    } catch {
      // Try the next token source (cookie first, then Authorization header).
    }
  }

  return res.status(401).json({ error: "Invalid or expired token" });
}
