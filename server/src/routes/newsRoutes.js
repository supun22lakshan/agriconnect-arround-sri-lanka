import { Router } from "express";
import { listPublicNews, listAdminNews, createNews, updateNews, deleteNews } from "../controllers/newsController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.get("/", listPublicNews);
router.get("/admin", requireAuth, requireRole("admin"), listAdminNews);
router.post("/", requireAuth, requireRole("admin"), createNews);
router.patch("/:id", requireAuth, requireRole("admin"), updateNews);
router.delete("/:id", requireAuth, requireRole("admin"), deleteNews);

export default router;
