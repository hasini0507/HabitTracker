
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

import {
  getReminders,
  getHabitReminder,
  createReminder,
  updateReminder,
  toggleReminder,
  deleteReminder,
} from "../controllers/reminderController.js";

const router = Router();

// All reminder routes require authentication
router.use(requireAuth);

// Retrieve all reminders
router.get("/", getReminders);

// Retrieve reminder for a specific habit
router.get("/habit/:habitId", getHabitReminder);

// Create a new reminder
router.post("/", createReminder);

// Update reminder settings
router.put("/:id", updateReminder);

// Enable or disable reminder
router.patch("/:id/toggle", toggleReminder);

// Delete reminder
router.delete("/:id", deleteReminder);

export default router;
