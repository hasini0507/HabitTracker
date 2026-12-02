import { DateTime } from "luxon";

import HabitLog from "../models/HabitLog.js";
import FriendRequest from "../models/FriendRequest.js";
import ChallengeParticipant from "../models/ChallengeParticipant.js";

export function challengeToday(challenge) {
  return DateTime.now()
    .setZone(challenge.timezone || "UTC")
    .toISODate();
}

export function getChallengeStatus(challenge) {
  if (challenge.status === "cancelled") {
    return "cancelled";
  }

  const today = challengeToday(challenge);

  if (today < challenge.startDate) {
    return "upcoming";
  }

  if (today > challenge.endDate) {
    return "completed";
  }

  return "active";
}

export async function areFriends(a, b) {
  const relationship = await FriendRequest.exists({
    status: "accepted",

    $or: [
      { from: a, to: b },
      { from: b, to: a },
    ],
  });

  return Boolean(relationship);
}

export async function canViewChallenge(
  challenge,
  userId
) {
  if (String(challenge.creator) === String(userId)) {
    return true;
  }

  const membership =
    await ChallengeParticipant.exists({
      challenge: challenge._id,
      user: userId,
      status: {
        $in: ["joined", "invited"],
      },
    });

  if (membership) return true;

  if (challenge.visibility === "public") {
    return true;
  }

  if (challenge.visibility === "friends") {
    return areFriends(
      challenge.creator,
      userId
    );
  }

  return false;
}

export async function buildChallengeLeaderboard(
  challenge,
  viewerId
) {

    if (challenge.finalizedAt && challenge.finalResults) {
  return {
    ...challenge.finalResults,

    status: "completed",

    isFinal: true,

    finalizedAt: challenge.finalizedAt,

    entries: (
      challenge.finalResults.entries || []
    ).map((entry) => ({
      ...entry,

      isYou:
        String(entry.userId) === String(userId),
    })),
  };
}
  const participants =
    await ChallengeParticipant.find({
      challenge: challenge._id,
      status: "joined",
    })
      .populate("user", "name username avatar")
      .lean();

  const today = challengeToday(challenge);

  const end =
    today < challenge.endDate
      ? today
      : challenge.endDate;

  const entries = await Promise.all(
    participants
      .filter((participant) => participant.user)
      .map(async (participant) => {
        const joinedDate = participant.joinedAt
          ? DateTime.fromJSDate(
              new Date(participant.joinedAt)
            )
              .setZone(challenge.timezone || "UTC")
              .toISODate()
          : challenge.startDate;

        const start =
          joinedDate > challenge.startDate
            ? joinedDate
            : challenge.startDate;

        let completions = 0;

        if (participant.habit && start <= end) {
          const dates = await HabitLog.distinct(
            "completedDate",
            {
              user: participant.user._id,
              habit: participant.habit,
              completed: true,
              completedDate: {
                $gte: start,
                $lte: end,
              },
            }
          );

          completions = dates.length;
        }

        const target = challenge.targetCompletions;

        const progress = Math.min(
          100,
          Math.round(
            (completions / target) * 100
          )
        );

        return {
          userId: participant.user._id,
          name: participant.user.name,
          username: participant.user.username,
          avatar: participant.user.avatar,

          completions,
          target,
          progress,

          achieved: completions >= target,

          isYou:
            String(participant.user._id) ===
            String(viewerId),
        };
      })
  );

  entries.sort(
    (a, b) =>
      b.completions - a.completions ||
      (a.username || a.name || "").localeCompare(
        b.username || b.name || ""
      )
  );

  let rank = 0;
  let previous = null;

  entries.forEach((entry, index) => {
    if (entry.completions !== previous) {
      rank = index + 1;
    }

    entry.rank = rank;
    previous = entry.completions;
  });

  return {
    challengeId: challenge._id,
    status: getChallengeStatus(challenge),
    startDate: challenge.startDate,
    endDate: challenge.endDate,
    targetCompletions: challenge.targetCompletions,
    participantCount: entries.length,
    entries,
  };
}