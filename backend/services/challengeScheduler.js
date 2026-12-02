import cron from "node-cron";

import Challenge from "../models/Challenge.js";

import {
  getChallengeStatus,
  buildChallengeLeaderboard,
} from "./challengeService.js";

import {
  notifyChallenge,
} from "./challengeNotificationService.js";

import { publish } from "../utils/realtime.js";

let task = null;
let running = false;

export async function finalizeChallenge(challenge) {
  if (challenge.finalizedAt) return false;

  if (getChallengeStatus(challenge) !== "completed") {
    return false;
  }

  const board = await buildChallengeLeaderboard(
    challenge,
    challenge.creator
  );

  const entries = (board.entries || []).map(
    ({ isYou, ...entry }) => entry
  );

  const finalizedAt = new Date();

  const updated = await Challenge.findOneAndUpdate(
    {
      _id: challenge._id,
      finalizedAt: null,
      status: { $ne: "cancelled" },
    },
    {
      $set: {
        status: "completed",
        finalizedAt,
        finalResults: {
          ...board,
          status: "completed",
          entries,
          finalizedAt,
        },
      },
    },
    { new: true }
  );

  if (!updated) return false;

  await Promise.allSettled(
    entries.map(async (entry) => {
      await notifyChallenge({
        userId: entry.userId,
        challenge: updated,
        event: "completed",
        title: entry.achieved
          ? "Challenge target achieved! 🏆"
          : "Challenge completed",
        message: `You finished "${updated.title}" with ${entry.completions}/${entry.target} completions and rank #${entry.rank}.`,
      });

      publish(
        entry.userId,
        "challenges-updated",
        {
          challengeId: String(updated._id),
          type: "completed",
        }
      );
    })
  );

  return true;
}

export async function runChallengeScheduler() {
  if (running) return;

  running = true;

  try {
    const cursor = Challenge.find({
      status: {
        $in: ["upcoming", "active", "completed"],
      },
      finalizedAt: null,
    }).cursor();

    for await (const challenge of cursor) {
      try {
        const status = getChallengeStatus(challenge);

        if (status === "completed") {
          await finalizeChallenge(challenge);
        } else if (
          status === "active" &&
          challenge.status === "upcoming"
        ) {
          await Challenge.updateOne(
            {
              _id: challenge._id,
              status: "upcoming",
            },
            {
              $set: { status: "active" },
            }
          );
        }
      } catch (error) {
        console.error(
          "[Challenge Finalization]",
          challenge._id,
          error.message
        );
      }
    }
  } catch (error) {
    console.error(
      "[Challenge Scheduler]",
      error.message
    );
  } finally {
    running = false;
  }
}

export function startChallengeScheduler() {
  if (
    task ||
    process.env.CHALLENGE_SCHEDULER_ENABLED === "false"
  ) {
    return;
  }

  task = cron.schedule(
    "*/5 * * * *",
    runChallengeScheduler
  );

  console.log("Challenge scheduler started.");

  void runChallengeScheduler();
}

export function stopChallengeScheduler() {
  if (task) {
    task.stop();
    task = null;
  }
}