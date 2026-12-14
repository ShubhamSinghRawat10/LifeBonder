import { Router } from "express";
import { createDonor, deleteMyDonorProfile, getMyDonorProfile, searchDonors, updateMyDonorProfile } from "../controllers/donorController.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

router.get("/search", rateLimit({ windowMs: 60_000, maxRequests: 60 }), asyncHandler(searchDonors));
router.post("/search", rateLimit({ windowMs: 60_000, maxRequests: 60 }), asyncHandler(searchDonors));
router.get("/me", requireAuth, asyncHandler(getMyDonorProfile));
router.patch("/me", requireAuth, asyncHandler(updateMyDonorProfile));
router.delete("/me", requireAuth, asyncHandler(deleteMyDonorProfile));
router.post("/", requireAuth, rateLimit({ windowMs: 60 * 60_000, maxRequests: 5 }), asyncHandler(createDonor));

export default router;
