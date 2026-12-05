import { Router } from "express";
import { getAdminOverview, listFarmers, updateFarmerVerification } from "../controllers/adminController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));
router.get("/overview", getAdminOverview);
router.get("/farmers", listFarmers);
router.patch("/farmers/:id/verification", updateFarmerVerification);

export default router;
