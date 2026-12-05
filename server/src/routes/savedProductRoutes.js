import { Router } from "express";
import { listSavedProducts, removeSavedProduct, saveProduct } from "../controllers/savedProductController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.use(requireAuth, requireRole("customer"));
router.get("/", listSavedProducts);
router.post("/:productId", saveProduct);
router.delete("/:productId", removeSavedProduct);

export default router;
