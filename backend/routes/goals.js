import { Router } from "express";
import rateLimit from "express-rate-limit";

import { requireAuth } from "../middleware/auth.js";

import {
  activateGoal,
  getGoals,
  getGoal,
  updateGoalStatus,
  deleteGoal,
  reviewGoal,
  getGoalReviews,
} from "../controllers/goalController.js";

const router = Router();

router.use(requireAuth);

const reviewLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  max: 3,

  standardHeaders: true,

  legacyHeaders: false,

  keyGenerator: (req) =>
    String(req.user._id),

  message: {
    message:
      "Too many AI reviews. Please try again later.",
  },
});

router.get("/", getGoals);

router.post("/activate", activateGoal);

router.get("/:id", getGoal);

router.get("/:id/reviews", getGoalReviews);

router.post(
  "/:id/review",
  reviewLimiter,
  reviewGoal
);

router.patch("/:id/status", updateGoalStatus);

router.delete("/:id", deleteGoal);

export default router;