import { Router } from "express";
import { createProduct, getProduct, hideProduct, listMyProducts, listProducts, updateProduct, updateProductInventory } from "../controllers/productController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";
import { uploadProductImages } from "../middleware/uploadImages.js";
import { parseProductInput, createProductSchema, updateProductSchema } from "../utils/productValidation.js";

const router = Router();

router.get("/", listProducts);
router.get("/mine", requireAuth, requireRole("farmer"), listMyProducts);
router.get("/:id", getProduct);
router.post("/", requireAuth, requireRole("farmer"), uploadProductImages, parseProductInput(createProductSchema), createProduct);
router.patch("/:id/inventory", requireAuth, requireRole("farmer"), updateProductInventory);
router.patch("/:id", requireAuth, requireRole("farmer"), uploadProductImages, parseProductInput(updateProductSchema), updateProduct);
router.delete("/:id", requireAuth, requireRole("farmer"), hideProduct);

export default router;
