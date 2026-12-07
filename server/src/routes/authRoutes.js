import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { getCurrentUser, login, logout, register } from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { registrationSchema, validateBody } from "../utils/validation.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: "Too many unsuccessful login attempts. Please try again later." },
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

router.post("/register", validateBody(registrationSchema), register);
router.post("/login", loginLimiter, validateBody(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, getCurrentUser);

export default router;
