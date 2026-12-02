
import mongoose from "mongoose";
import Reminder from "../models/Reminder.js";
import Habit from "../models/Habit.js";
import {
  calculateNextRunAt,
} from "../utils/reminderSchedule.js";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

// Validate MongoDB ObjectId
function isValidId(id) {
  return (
    typeof id === "string" &&
    mongoose.isValidObjectId(id)
  );
}

// Centralized error handling
function handleError(res, error) {
  console.error(
    "Reminder controller error:",
    error.message
  );

  if (error.code === 11000) {
    return res.status(409).json({
      message:
        "A reminder already exists for this habit.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: Object.values(error.errors)
        .map((item) => item.message)
        .join(" "),
    });
  }

  return res.status(500).json({
    message:
      "Unable to process reminder request. Please try again.",
  });
}

// Validate and normalize reminder input
function normalizeReminder(body, existing = null) {
  const enabled =
    body.enabled !== undefined
      ? body.enabled
      : existing?.enabled ?? true;

  const time =
    body.time !== undefined
      ? body.time
      : existing?.time;

  const frequency =
    body.frequency !== undefined
      ? body.frequency
      : existing?.frequency ?? "daily";

  let daysOfWeek =
    body.daysOfWeek !== undefined
      ? body.daysOfWeek
      : existing?.daysOfWeek ?? ALL_DAYS;

  const message =
    body.message !== undefined
      ? body.message
      : existing?.message ?? "";

  if (typeof enabled !== "boolean") {
    throw new Error(
      "Enabled must be true or false."
    );
  }

  if (
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  ) {
    throw new Error(
      "Enter a valid reminder time in HH:mm format."
    );
  }

  if (!["daily", "weekly"].includes(frequency)) {
    throw new Error(
      "Frequency must be daily or weekly."
    );
  }

  if (frequency === "daily") {
    daysOfWeek = [...ALL_DAYS];
  } else {
    if (
      !Array.isArray(daysOfWeek) ||
      daysOfWeek.length === 0 ||
      daysOfWeek.length > 7 ||
      !daysOfWeek.every(
        (day) =>
          Number.isInteger(day) &&
          day >= 0 &&
          day <= 6
      )
    ) {
      throw new Error(
        "Select at least one valid reminder day."
      );
    }

    daysOfWeek = [
      ...new Set(daysOfWeek),
    ].sort((a, b) => a - b);
  }

  if (
    typeof message !== "string" ||
    message.trim().length > 250
  ) {
    throw new Error(
      "Reminder message must not exceed 250 characters."
    );
  }

  const channels = {
    inApp: existing?.channels?.inApp ?? true,
    browser: existing?.channels?.browser ?? false,
    email: existing?.channels?.email ?? false,
  };

  if (body.channels !== undefined) {
    if (
      !body.channels ||
      typeof body.channels !== "object" ||
      Array.isArray(body.channels)
    ) {
      throw new Error(
        "Invalid notification channels."
      );
    }

    for (const key of [
      "inApp",
      "browser",
      "email",
    ]) {
      if (body.channels[key] !== undefined) {
        if (
          typeof body.channels[key] !== "boolean"
        ) {
          throw new Error(
            `${key} must be true or false.`
          );
        }

        channels[key] = body.channels[key];
      }
    }
  }

  if (
    enabled &&
    !channels.inApp &&
    !channels.browser &&
    !channels.email
  ) {
    throw new Error(
      "Select at least one notification channel."
    );
  }

  return {
    enabled,
    time,
    frequency,
    daysOfWeek,
    channels,
    message: message.trim(),
  };
}

// GET /api/reminders
// Retrieve all reminders belonging to the user
export const getReminders = async (req, res) => {
  try {
    const reminders = await Reminder.find({
      user: req.user._id,
    })
      .populate(
        "habit",
        "name icon color category isArchived"
      )
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      reminders: reminders.filter(
        (reminder) => reminder.habit !== null
      ),
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// GET /api/reminders/habit/:habitId
// Retrieve reminder for a specific habit
export const getHabitReminder = async (
  req,
  res
) => {
  try {
    const { habitId } = req.params;

    if (!isValidId(habitId)) {
      return res.status(400).json({
        message: "Invalid habit ID.",
      });
    }

    const habit = await Habit.findOne({
      _id: habitId,
      user: req.user._id,
    }).select("_id");

    if (!habit) {
      return res.status(404).json({
        message: "Habit not found.",
      });
    }

    const reminder = await Reminder.findOne({
      user: req.user._id,
      habit: habitId,
    });

    return res.status(200).json({
      reminder: reminder || null,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// POST /api/reminders
// Create a reminder
export const createReminder = async (
  req,
  res
) => {
  try {
    const body = req.body || {};
    const { habitId } = body;

    if (!isValidId(habitId)) {
      return res.status(400).json({
        message: "Invalid habit ID.",
      });
    }

    const habit = await Habit.findOne({
      _id: habitId,
      user: req.user._id,
      isArchived: false,
    });

    if (!habit) {
      return res.status(404).json({
        message:
          "Active habit not found.",
      });
    }

    const existing = await Reminder.findOne({
      user: req.user._id,
      habit: habitId,
    });

    if (existing) {
      return res.status(409).json({
        message:
          "A reminder already exists for this habit.",
      });
    }

    let settings;

    try {
      settings = normalizeReminder(body);
    } catch (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    const timezone =
      req.user.timezone || "UTC";

    const nextRunAt = settings.enabled
      ? calculateNextRunAt({
          ...settings,
          timezone,
        })
      : null;

    const reminder = await Reminder.create({
      user: req.user._id,
      habit: habitId,
      ...settings,
      nextRunAt,
    });

    return res.status(201).json({
      message:
        "Reminder created successfully.",
      reminder,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PUT /api/reminders/:id
// Update reminder settings
export const updateReminder = async (
  req,
  res
) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid reminder ID.",
      });
    }

    const reminder = await Reminder.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!reminder) {
      return res.status(404).json({
        message: "Reminder not found.",
      });
    }

    const habit = await Habit.findOne({
      _id: reminder.habit,
      user: req.user._id,
      isArchived: false,
    });

    if (!habit) {
      return res.status(404).json({
        message: "Active habit not found.",
      });
    }

    let settings;

    try {
      settings = normalizeReminder(
        req.body || {},
        reminder
      );
    } catch (error) {
      return res.status(400).json({
        message: error.message,
      });
    }

    Object.assign(reminder, settings);

    reminder.nextRunAt = settings.enabled
      ? calculateNextRunAt({
          ...settings,
          timezone:
            req.user.timezone || "UTC",
        })
      : null;

    await reminder.save();

    return res.status(200).json({
      message:
        "Reminder updated successfully.",
      reminder,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// PATCH /api/reminders/:id/toggle
// Enable or disable reminder
export const toggleReminder = async (
  req,
  res
) => {
  try {
    const { id } = req.params;
    const { enabled } = req.body || {};

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid reminder ID.",
      });
    }

    if (typeof enabled !== "boolean") {
      return res.status(400).json({
        message:
          "Enabled must be true or false.",
      });
    }

    const reminder = await Reminder.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!reminder) {
      return res.status(404).json({
        message: "Reminder not found.",
      });
    }

    if (enabled) {
      const habit = await Habit.findOne({
        _id: reminder.habit,
        user: req.user._id,
        isArchived: false,
      }).select("_id");

      if (!habit) {
        return res.status(404).json({
          message: "Active habit not found.",
        });
      }

      if (
        !reminder.channels?.inApp &&
        !reminder.channels?.browser &&
        !reminder.channels?.email
      ) {
        return res.status(400).json({
          message:
            "Select at least one notification channel.",
        });
      }
    }

    reminder.enabled = enabled;

    reminder.nextRunAt = enabled
      ? calculateNextRunAt({
          time: reminder.time,
          frequency: reminder.frequency,
          daysOfWeek: reminder.daysOfWeek,
          timezone:
            req.user.timezone || "UTC",
        })
      : null;

    await reminder.save();

    return res.status(200).json({
      message: enabled
        ? "Reminder enabled successfully."
        : "Reminder disabled successfully.",
      reminder,
    });
  } catch (error) {
    return handleError(res, error);
  }
};

// DELETE /api/reminders/:id
// Delete reminder configuration
export const deleteReminder = async (
  req,
  res
) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid reminder ID.",
      });
    }

    const reminder =
      await Reminder.findOneAndDelete({
        _id: id,
        user: req.user._id,
      });

    if (!reminder) {
      return res.status(404).json({
        message: "Reminder not found.",
      });
    }

    return res.status(200).json({
      message:
        "Reminder deleted successfully.",
    });
  } catch (error) {
    return handleError(res, error);
  }
};
