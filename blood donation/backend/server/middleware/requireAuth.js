import jwt from "jsonwebtoken";

export function requireAuth(req, res, next) {
  const [scheme, token] = String(req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Sign in to continue." });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) return res.status(503).json({ message: "Authentication is not configured." });
    const payload = jwt.verify(token, secret);
    if (!payload.userId) return res.status(401).json({ message: "Please sign in again." });
    req.user = { id: payload.userId, email: payload.email };
    next();
  } catch {
    return res.status(401).json({ message: "Your session expired. Please sign in again." });
  }
}
