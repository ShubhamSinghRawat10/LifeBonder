import { Router } from "express";
import { createBloodRequest, listDonorInbox, listMyRequests, updateRequestStatus } from "../controllers/bloodRequestController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();
router.use(requireAuth);
router.post("/", rateLimit({ windowMs: 60 * 60_000, maxRequests: 10 }), asyncHandler(createBloodRequest));
router.get("/mine", asyncHandler(listMyRequests));
router.get("/inbox", asyncHandler(listDonorInbox));
router.patch("/:id/status", asyncHandler(updateRequestStatus));

export default router;
