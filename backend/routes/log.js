import { Router } from "express";
import * as controller from "../controllers/logController.js";
import { requireAuth } from "../middleware/auth.js";
const router = Router(); router.use(requireAuth);
router.post("/toggle", controller.toggle); router.post("/", controller.complete); router.delete("/", controller.uncomplete); router.get("/today", controller.today); router.get("/range", controller.range); router.get("/heatmap", controller.heatmap); router.get("/stats", controller.stats);
export default router;
