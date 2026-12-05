import { Router } from "express";
import { archiveCenter, createCenter, listAdminCenters, listPublicCenters, updateCenter } from "../controllers/distributionCenterController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.get("/", listPublicCenters);
router.get("/admin", requireAuth, requireRole("admin"), listAdminCenters);
router.post("/", requireAuth, requireRole("admin"), createCenter);
router.patch("/:id", requireAuth, requireRole("admin"), updateCenter);
router.delete("/:id", requireAuth, requireRole("admin"), archiveCenter);

export default router;
