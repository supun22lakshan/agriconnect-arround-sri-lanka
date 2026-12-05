import { Router } from "express";
import { listSavedProducts, removeSavedProduct, saveProduct, updateSavedProductAlerts } from "../controllers/savedProductController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.use(requireAuth, requireRole("customer"));
router.get("/", listSavedProducts);
router.post("/:productId", saveProduct);
router.patch("/:productId/alerts", updateSavedProductAlerts);
router.delete("/:productId", removeSavedProduct);

export default router;
