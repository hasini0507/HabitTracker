import mongoose from "mongoose";
import { DateTime } from "luxon";

import GoalPlan from "../models/GoalPlan.js";
import CoachHistory from "../models/CoachHistory.js";
import Habit from "../models/Habit.js";
import {
  generateGoalReview,
} from "../services/goalReviewService.js";

import {
  normalizeHabitName,
  normalizePlanHabits,
} from "../utils/planHabits.js";
import GoalReview from "../models/GoalReview.js";

import {
  createCacheSignature,
} from "../utils/aiCache.js";
import {
  calculateGoalProgress,
} from "../services/goalProgressService.js";

// ==========================================
// 1. ACTIVATE GOAL
// ==========================================

export async function activateGoal(req, res) {
  try {
    const { historyId } = req.body || {};

    if (!mongoose.isValidObjectId(historyId)) {
      return res.status(400).json({
        message: "Invalid plan ID.",
      });
    }

    const history = await CoachHistory.findOne({
      _id: historyId,
      user: req.user._id,
      type: "habit_plan",
    });

    if (!history) {
      return res.status(404).json({
        message: "Habit plan not found.",
      });
    }

    const existingPlan = await GoalPlan.findOne({
      user: req.user._id,
      coachHistory: historyId,
    });

    if (existingPlan) {
      return res.json({
        message: "This goal has already been activated.",
        plan: existingPlan,
        progress: await calculateGoalProgress(existingPlan),
      });
    }

    const recommendations = normalizePlanHabits(
      history.recommendedHabits
    );

    if (!recommendations.length) {
      return res.status(400).json({
        message:
          "Generate a new plan with trackable habits first.",
      });
    }

    const timezone = req.user.timezone || "UTC";

    const today = DateTime.now().setZone(timezone);

    const startDate = today.toISODate();

    const endDate = today
      .plus({ days: history.duration - 1 })
      .toISODate();

    const existingHabits = await Habit.find({
      user: req.user._id,
      isArchived: false,
    }).sort({ order: 1, createdAt: 1 });

    const habitMap = new Map();

    for (const habit of existingHabits) {
      const key = normalizeHabitName(habit.name);

      if (!habitMap.has(key)) {
        habitMap.set(key, habit);
      }
    }

    const lastHabit = await Habit.findOne({
      user: req.user._id,
    }).sort({ order: -1 });

    let nextOrder = (lastHabit?.order ?? -1) + 1;

    const linkedHabits = [];

    for (const recommendation of recommendations) {
      const key = normalizeHabitName(
        recommendation.name
      );

      let habit = habitMap.get(key);

      if (!habit) {
        habit = await Habit.create({
          ...recommendation,
          user: req.user._id,
          order: nextOrder++,
        });

        habitMap.set(key, habit);
      }

      linkedHabits.push({
        habit: habit._id,
        name: habit.name,
        frequency: habit.frequency,
        targetDays: habit.targetDays,
        linkedDate: startDate,
      });
    }

    const plan = await GoalPlan.create({
      user: req.user._id,

      coachHistory: history._id,

      goal: history.goal,

      duration: history.duration,

      experienceLevel:
        history.experienceLevel || "beginner",

      availableMinutes:
        history.availableMinutes || 30,

      difficulty:
        history.difficulty || "moderate",

      timezone,

      startDate,

      endDate,

      habits: linkedHabits,

      status: "active",
    });

    return res.status(201).json({
      message: "Goal activated successfully.",

      plan,

      progress: await calculateGoalProgress(plan),
    });

  } catch (error) {
    console.error("[Activate Goal]", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        message:
          "This goal was already activated. Refresh your goals.",
      });
    }

    return res.status(500).json({
      message: "Unable to activate goal.",
    });
  }
}

// ==========================================
// 2. GET ALL GOALS
// ==========================================

export async function getGoals(req, res) {
  try {
    const filter = {
      user: req.user._id,
    };

    if (
      ["active", "completed", "abandoned"].includes(
        req.query.status
      )
    ) {
      filter.status = req.query.status;
    }

    const plans = await GoalPlan.find(filter)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const goals = await Promise.all(
      plans.map(async (plan) => ({
        ...plan,
        progress: await calculateGoalProgress(plan),
      }))
    );

    return res.json({ goals });

  } catch (error) {
    console.error("[Goals]", error.message);

    return res.status(500).json({
      message: "Unable to load goals.",
    });
  }
}

// ==========================================
// 3. GET SINGLE GOAL
// ==========================================

export async function getGoal(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid goal ID.",
      });
    }

    const plan = await GoalPlan.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!plan) {
      return res.status(404).json({
        message: "Goal not found.",
      });
    }

    return res.json({
      plan,
      progress: await calculateGoalProgress(plan),
    });

  } catch (error) {
    console.error("[Goal]", error.message);

    return res.status(500).json({
      message: "Unable to load goal.",
    });
  }
}

// ==========================================
// 4. UPDATE GOAL STATUS
// ==========================================

export async function updateGoalStatus(req, res) {
  try {
    const { status } = req.body || {};

    if (
      !mongoose.isValidObjectId(req.params.id) ||
      !["completed", "abandoned"].includes(status)
    ) {
      return res.status(400).json({
        message: "Invalid goal status request.",
      });
    }

    const plan = await GoalPlan.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
        status: "active",
      },
      {
        $set: {
          status,

          completedAt:
            status === "completed"
              ? new Date()
              : null,

          abandonedAt:
            status === "abandoned"
              ? new Date()
              : null,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!plan) {
      return res.status(404).json({
        message: "Active goal not found.",
      });
    }

    return res.json({
      message: `Goal marked as ${status}.`,

      plan,

      progress: await calculateGoalProgress(plan),
    });

  } catch (error) {
    console.error("[Goal Status]", error.message);

    return res.status(500).json({
      message: "Unable to update goal.",
    });
  }
}

// ==========================================
// 5. DELETE GOAL
// ==========================================
export async function deleteGoal(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid goal ID.",
      });
    }

    const plan = await GoalPlan.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!plan) {
      return res.status(404).json({
        message: "Goal not found.",
      });
    }

    // Delete associated AI goal reviews
    await GoalReview.deleteMany({
      user: req.user._id,
      goalPlan: plan._id,
    });

    return res.json({
      message:
        "Goal and associated AI reviews deleted. Your habits and completions are preserved.",
    });

  } catch (error) {
    console.error("[Delete Goal]", error.message);

    return res.status(500).json({
      message: "Unable to delete goal.",
    });
  }
}
// ==========================================
// 6. AI GOAL PERFORMANCE REVIEW
// ==========================================

export async function reviewGoal(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid goal ID.",
      });
    }

    const plan = await GoalPlan.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!plan) {
      return res.status(404).json({
        message: "Goal not found.",
      });
    }

    const progress = await calculateGoalProgress(plan);

    const signature = createCacheSignature({
      progress: JSON.parse(JSON.stringify(progress)),
      experienceLevel: plan.experienceLevel,
      availableMinutes: plan.availableMinutes,
      difficulty: plan.difficulty,
    });

    const force = req.body?.force === true;

    // Reuse an existing AI review when
    // the user's progress has not changed.

    if (!force) {
      const cachedReview = await GoalReview.findOne({
        user: req.user._id,
        goalPlan: plan._id,
        signature,
        source: "ai",
      }).sort({ generatedAt: -1 });

      if (cachedReview) {
        console.log(
          "[Goal Review] Cached review reused."
        );

        return res.json({
          ...cachedReview.toObject(),
          goalId: plan._id,
          cached: true,
        });
      }
    }

    // Generate a fresh review.

    const review = await generateGoalReview(
      plan,
      progress
    );

    const savedReview = await GoalReview.create({
      user: req.user._id,

      goalPlan: plan._id,

      content: review.content,

      source: review.source,

      progress,

      signature,

      generatedAt: review.generatedAt,
    });

    console.log(
      "[Goal Review] New review saved."
    );

    return res.json({
      ...savedReview.toObject(),
      goalId: plan._id,
      cached: false,
    });

  } catch (error) {
    console.error(
      "[Goal Review]",
      error.message
    );

    return res.status(500).json({
      message: "Unable to generate goal review.",
    });
  }
}

export async function getGoalReviews(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid goal ID.",
      });
    }

    const plan = await GoalPlan.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!plan) {
      return res.status(404).json({
        message: "Goal not found.",
      });
    }

    const reviews = await GoalReview.find({
      user: req.user._id,
      goalPlan: plan._id,
    })
      .sort({
        generatedAt: -1,
        _id: -1,
      })
      .limit(20)
      .lean();

    return res.json({
      reviews,
    });

  } catch (error) {
    console.error(
      "[Goal Review History]",
      error.message
    );

    return res.status(500).json({
      message: "Unable to load review history.",
    });
  }
}