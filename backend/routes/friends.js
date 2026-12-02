import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import * as friends from "../controllers/friendController.js";

const router = Router();
router.use(requireAuth);
router.get("/stream", friends.stream);
router.put("/username", friends.setUsername);
router.get("/search", friends.search);
router.get("/overview", friends.overview);
router.get("/leaderboard", friends.leaderboard);
router.post("/requests", friends.sendRequest);
router.post("/requests/:id/accept", friends.acceptRequest);
router.delete("/requests/:id", friends.declineRequest);
router.delete("/requests/:id/cancel", friends.cancelRequest);
router.delete("/friends/:id", friends.removeFriend);
router.get("/messages/:userId", friends.messages);
router.post("/messages/:userId", friends.sendMessage);
export default router;
