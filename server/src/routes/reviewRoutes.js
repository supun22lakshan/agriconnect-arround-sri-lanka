import { Router } from "express";
import { createReview, listFarmerReviews, listMyReviews } from "../controllers/reviewController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();

router.get("/mine", requireAuth, requireRole("customer"), listMyReviews);
router.get("/farmer/:farmerId", listFarmerReviews);
router.post("/", requireAuth, requireRole("customer"), createReview);

export default router;
