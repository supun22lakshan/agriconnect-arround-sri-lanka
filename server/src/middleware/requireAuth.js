import jwt from "jsonwebtoken";
import { User } from "../models/index.js";

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.accessToken;
    if (!token) return res.status(401).json({ success: false, message: "Authentication required." });
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await User.findById(payload.sub).select("name email role customerType farmerVerification farmerVerificationNote isActive preferredLanguage");
    if (!user || !user.isActive) return res.status(401).json({ success: false, message: "Account is unavailable." });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Session is invalid or expired." });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "You do not have permission to access this resource." });
    }
    next();
  };
}
