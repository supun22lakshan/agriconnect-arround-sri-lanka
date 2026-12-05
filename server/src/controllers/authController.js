import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";

function cookieOptions() {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "none" : "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    customerType: user.customerType,
    farmerVerification: user.farmerVerification,
    farmerVerificationNote: user.farmerVerificationNote || "",
    preferredLanguage: user.preferredLanguage,
  };
}

export async function register(req, res, next) {
  try {
    const data = req.validatedBody;
    const email = data.email.toLowerCase();
    const existing = await User.findOne({ email }).lean();
    if (existing) return res.status(409).json({ success: false, message: "An account with this email already exists." });

    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await User.create({
      name: data.name,
      email,
      passwordHash,
      role: data.role,
      customerType: data.customerType,
      phone: data.phone,
      nic: data.nic?.toUpperCase(),
      nicFormatValidatedAt: data.nic ? new Date() : null,
      farm: data.farm,
      preferredLanguage: data.preferredLanguage,
    });

    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: "7d" });
    res.cookie("accessToken", token, cookieOptions());
    return res.status(201).json({ success: true, user: publicUser(user), note: "NIC format validation is not identity verification." });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect." });
    }
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_ACCESS_SECRET, { expiresIn: "7d" });
    res.cookie("accessToken", token, cookieOptions());
    return res.json({ success: true, user: publicUser(user) });
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie("accessToken", { ...cookieOptions(), maxAge: undefined });
  return res.json({ success: true, message: "Logged out successfully." });
}

export function getCurrentUser(req, res) {
  return res.json({ success: true, user: publicUser(req.user) });
}
