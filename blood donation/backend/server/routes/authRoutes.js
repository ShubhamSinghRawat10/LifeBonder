import { Router } from "express";
import { loginUser, registerUser } from "../controllers/authController.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { asyncHandler } from "../middleware/asyncHandler.js";

const router = Router();

const authRateLimit = rateLimit({ windowMs: 60_000, maxRequests: 10 });
router.post("/register", authRateLimit, asyncHandler(registerUser));
router.post("/login", authRateLimit, asyncHandler(loginUser));

export default router;
