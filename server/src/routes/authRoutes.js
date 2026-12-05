import { Router } from "express";
import { z } from "zod";
import { getCurrentUser, login, logout, register } from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { registrationSchema, validateBody } from "../utils/validation.js";

const router = Router();
const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

router.post("/register", validateBody(registrationSchema), register);
router.post("/login", validateBody(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, getCurrentUser);

export default router;
