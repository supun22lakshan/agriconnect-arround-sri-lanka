import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "../src/models/index.js";

const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  throw new Error("Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD before running the admin seed.");
}
if (ADMIN_PASSWORD.length < 14) {
  throw new Error("ADMIN_PASSWORD must be at least 14 characters long.");
}

try {
  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email }).select("+passwordHash");
  if (existing) {
    if (existing.role === "admin") {
      console.log("An administrator with this email already exists; no changes were made.");
    } else {
      throw new Error("That email is already registered to a non-admin account. Use a separate admin email.");
    }
  } else {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await User.create({
      name: ADMIN_NAME.trim(),
      email,
      passwordHash,
      role: "admin",
      isActive: true,
      preferredLanguage: "en",
      farmerVerification: "pending",
    });
    console.log("Administrator account created. Remove the bootstrap credentials from your environment.");
  }
} finally {
  await mongoose.disconnect();
}
