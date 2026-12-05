import { Router } from "express";
import { createOrder, getFarmerSalesSummary, listCustomerOrders, listFarmerOrders, updateDeliveryDetails, updateOrderStatus } from "../controllers/orderController.js";
import { requireAuth, requireRole } from "../middleware/requireAuth.js";

const router = Router();

router.post("/", requireAuth, requireRole("customer"), createOrder);
router.get("/mine", requireAuth, requireRole("customer"), listCustomerOrders);
router.get("/farmer/summary", requireAuth, requireRole("farmer"), getFarmerSalesSummary);
router.get("/farmer", requireAuth, requireRole("farmer"), listFarmerOrders);
router.patch("/:id/status", requireAuth, updateOrderStatus);
router.patch("/:id/delivery", requireAuth, requireRole("farmer"), updateDeliveryDetails);

export default router;
