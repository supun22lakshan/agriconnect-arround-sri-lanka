import { Router } from "express";
import { cancelBidLot, createBidLot, getMyBidLots, listBidLots, placeBid } from "../controllers/bidController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();
router.get("/", listBidLots);
router.get("/mine", requireAuth, requireRole("farmer"), getMyBidLots);
router.post("/", requireAuth, requireRole("farmer"), createBidLot);
router.post("/:id/bids", requireAuth, requireRole("customer"), placeBid);
router.patch("/:id/cancel", requireAuth, requireRole("farmer"), cancelBidLot);
export default router;
