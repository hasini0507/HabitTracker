import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

import {
  createChallenge,
  getChallenges,
  getChallenge,
  inviteFriend,
  joinChallenge,
  declineInvitation,
  leaveChallenge,
  getLeaderboard,
  cancelChallenge,
} from "../controllers/challengeController.js";

const router = Router();

router.use(requireAuth);

router.get("/", getChallenges);

router.post("/", createChallenge);

router.get("/:id", getChallenge);

router.post("/:id/invite", inviteFriend);

router.post("/:id/join", joinChallenge);

router.post("/:id/decline", declineInvitation);

router.post("/:id/leave", leaveChallenge);

router.get("/:id/leaderboard", getLeaderboard);

router.patch("/:id/cancel", cancelChallenge);

export default router;