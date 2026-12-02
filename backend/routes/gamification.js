import { Router } from "express";

import {
  requireAuth,
} from "../middleware/auth.js";

import {
  getGamification,
} from "../controllers/gamificationController.js";

const router = Router();

router.use(requireAuth);

router.get("/", getGamification);

export default router;