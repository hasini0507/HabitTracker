import { Router } from "express";
import rateLimit from "express-rate-limit";

import * as controller from "../controllers/aiController.js";

import {
  getPersonalCoaching,
  createHabitPlan,
  coachChat,
  getCoachHistory,
  saveCoachHistory,
  deleteCoachHistory,
} from "../controllers/coachController.js";

import { requireAuth } from "../middleware/auth.js";

const router = Router();

const asyncHandler = (handler) =>
  (req, res, next) =>
    Promise.resolve(
      handler(req, res, next)
    ).catch(next);

const coachLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,

  keyGenerator: (req) => String(req.user._id),

  message: {
    message: "Too many coaching requests. Try again later.",
  },
});

router.use(requireAuth);

// Existing AI endpoints

router.get(
  "/weekly-report",
  asyncHandler(controller.weeklyReport)
);

router.post(
  "/weekly-report",
  asyncHandler(controller.weeklyReport)
);

router.post(
  "/habit-suggestions",
  asyncHandler(controller.habitSuggestions)
);

router.post(
  "/suggest-habits",
  asyncHandler(controller.habitSuggestions)
);

router.get(
  "/streak-recovery",
  asyncHandler(controller.recoveryCandidates)
);

router.post(
  "/recovery-plan",
  asyncHandler(controller.streakRecovery)
);

router.post(
  "/chat",
  asyncHandler(controller.chat)
);

router.get(
  "/morning-motivation",
  asyncHandler(controller.morningMotivation)
);

router.get(
  "/morning",
  asyncHandler(controller.morningMotivation)
);

// Advanced AI Coach

router.post(
  "/coach",
  coachLimiter,
  asyncHandler(getPersonalCoaching)
);

router.post(
  "/habit-plan",
  coachLimiter,
  asyncHandler(createHabitPlan)
);

router.post(
  "/coach/chat",
  coachLimiter,
  asyncHandler(coachChat)
);

router.get(
  "/coach/history",
  asyncHandler(getCoachHistory)
);

router.patch(
  "/coach/history/:id/save",
  asyncHandler(saveCoachHistory)
);

router.delete(
  "/coach/history/:id",
  asyncHandler(deleteCoachHistory)
);

export default router;