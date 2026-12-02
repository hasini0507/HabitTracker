import { Router } from "express";
import * as controller from "../controllers/habitController.js";
import { requireAuth } from "../middleware/auth.js";
const router = Router(); router.use(requireAuth);
router.patch("/reorder", controller.reorderHabits); router.get("/", controller.listHabits); router.post("/", controller.createHabit); router.get("/:id", controller.getHabit); router.put("/:id", controller.updateHabit); router.delete("/:id", controller.deleteHabit); router.patch("/:id/archive", controller.archiveHabit); router.put("/:id/archive", controller.archiveHabit);
export default router;
