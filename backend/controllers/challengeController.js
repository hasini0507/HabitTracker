import mongoose from "mongoose";
import { DateTime } from "luxon";

import Challenge from "../models/Challenge.js";
import ChallengeParticipant from "../models/ChallengeParticipant.js";
import Habit from "../models/Habit.js";

import {
  areFriends,
  canViewChallenge,
  challengeToday,
  getChallengeStatus,
  buildChallengeLeaderboard,
} from "../services/challengeService.js";
import {
  notifyChallengeInvitation,
  notifyChallengeJoined,
  notifyChallengeCancelled,
} from "../services/challengeNotificationService.js";

import { publish } from "../utils/realtime.js";

const validId = mongoose.isValidObjectId;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function handleError(res, error) {
  console.error("[Challenge]", error.message);

  if (error.code === 11000) {
    return res.status(409).json({
      message: "This challenge membership already exists.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: error.message,
    });
  }

  return res.status(error.status || 500).json({
    message: error.status
      ? error.message
      : "Unable to complete challenge operation.",
  });
}

function validDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  return DateTime.fromISO(value).isValid;
}

async function findChallenge(id, session = null) {
  if (!validId(id)) {
    fail(400, "Invalid challenge ID.");
  }

  const query = Challenge.findById(id);

  if (session) query.session(session);

  const challenge = await query;

  if (!challenge) {
    fail(404, "Challenge not found.");
  }

  return challenge;
}

async function findOwnedHabit(
  userId,
  habitId,
  session = null
) {
  if (!validId(habitId)) {
    fail(400, "Select a valid habit.");
  }

  const query = Habit.findOne({
    _id: habitId,
    user: userId,
    isArchived: false,
  });

  if (session) query.session(session);

  const habit = await query;

  if (!habit) {
    fail(404, "Active habit not found.");
  }

  return habit;
}

// ==========================================
// 1. CREATE CHALLENGE
// ==========================================

export async function createChallenge(req, res) {
  let session;

  try {
    const {
      title,
      description = "",
      category = "General",
      icon = "🏆",
      color = "#f97316",
      startDate,
      endDate,
      targetCompletions,
      visibility = "friends",
      maxParticipants = 20,
      habitId,
    } = req.body;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 100
    ) {
      fail(400, "Enter a valid challenge title.");
    }

    if (
      !validDate(startDate) ||
      !validDate(endDate)
    ) {
      fail(400, "Enter valid challenge dates.");
    }

    const timezone = req.user.timezone || "UTC";

    const today = DateTime.now()
      .setZone(timezone)
      .toISODate();

    if (startDate < today) {
      fail(400, "Challenge cannot start in the past.");
    }

    if (endDate < startDate) {
      fail(400, "End date must follow start date.");
    }

    const duration =
      DateTime.fromISO(endDate, { zone: timezone })
        .diff(
          DateTime.fromISO(startDate, { zone: timezone }),
          "days"
        ).days + 1;

    if (duration > 365) {
      fail(400, "Maximum challenge duration is 365 days.");
    }

    const target = Number(targetCompletions);
    const capacity = Number(maxParticipants);

    if (
      !Number.isInteger(target) ||
      target < 1 ||
      target > duration
    ) {
      fail(
        400,
        "Target completions must be between 1 and the challenge duration."
      );
    }

    if (
      !Number.isInteger(capacity) ||
      capacity < 2 ||
      capacity > 100
    ) {
      fail(400, "Participant limit must be 2–100.");
    }

    if (
      !["public", "friends", "private"]
        .includes(visibility)
    ) {
      fail(400, "Invalid challenge visibility.");
    }

    session = await mongoose.startSession();

    let challenge;

    await session.withTransaction(async () => {
      const habit = await findOwnedHabit(
        req.user._id,
        habitId,
        session
      );

      [challenge] = await Challenge.create(
        [
          {
            creator: req.user._id,
            title: title.trim(),
            description,
            category,
            icon,
            color,
            startDate,
            endDate,
            timezone,
            targetCompletions: target,
            visibility,
            maxParticipants: capacity,

            status:
              startDate === today
                ? "active"
                : "upcoming",
          },
        ],
        { session }
      );

      await ChallengeParticipant.create(
        [
          {
            challenge: challenge._id,
            user: req.user._id,
            habit: habit._id,
            role: "creator",
            status: "joined",
            joinedAt: new Date(),
          },
        ],
        { session }
      );
    });

    return res.status(201).json({
      message: "Challenge created successfully.",
      challenge,
    });

  } catch (error) {
    return handleError(res, error);

  } finally {
    if (session) await session.endSession();
  }
}

// ==========================================
// 2. LIST CHALLENGES
// ==========================================

export async function getChallenges(req, res) {
  try {
    const userId = req.user._id;

    const memberships =
      await ChallengeParticipant.find({
        user: userId,
        status: {
          $in: ["joined", "invited"],
        },
      }).lean();

    const membershipMap = new Map(
      memberships.map((item) => [
        String(item.challenge),
        item,
      ])
    );

    const challenges = await Challenge.find({
      $or: [
        { creator: userId },

        { visibility: "public" },

        { visibility: "friends" },

        {
          _id: {
            $in: memberships.map(
              (item) => item.challenge
            ),
          },
        },
      ],
    })
      .sort({ createdAt: -1 })
      .lean();

    const visible = [];

    for (const challenge of challenges) {
      if (
        !(await canViewChallenge(
          challenge,
          userId
        ))
      ) {
        continue;
      }

      const membership = membershipMap.get(
        String(challenge._id)
      );

      const participantCount =
        await ChallengeParticipant.countDocuments({
          challenge: challenge._id,
          status: "joined",
        });

      visible.push({
        ...challenge,

        status: getChallengeStatus(challenge),

        participantCount,

        membershipStatus:
          membership?.status || null,

        myHabitId:
          membership?.habit || null,

        isCreator:
          String(challenge.creator) ===
          String(userId),
      });

      if (visible.length >= 100) break;
    }

    return res.json({
      challenges: visible,
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 3. GET CHALLENGE DETAILS
// ==========================================

export async function getChallenge(req, res) {
  try {
    const challenge = await findChallenge(
      req.params.id
    );

    if (
      !(await canViewChallenge(
        challenge,
        req.user._id
      ))
    ) {
      fail(404, "Challenge not found.");
    }

    const membership =
      await ChallengeParticipant.findOne({
        challenge: challenge._id,
        user: req.user._id,
      });

    const participantCount =
      await ChallengeParticipant.countDocuments({
        challenge: challenge._id,
        status: "joined",
      });

    return res.json({
      challenge: {
        ...challenge.toObject(),

        status: getChallengeStatus(challenge),

        participantCount,
      },

      membership,
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 4. INVITE FRIEND
// ==========================================

export async function inviteFriend(req, res) {
  try {
    const challenge = await findChallenge(
      req.params.id
    );

    if (
      String(challenge.creator) !==
      String(req.user._id)
    ) {
      fail(403, "Only the creator can invite friends.");
    }

    const status = getChallengeStatus(challenge);

    if (
      !["upcoming", "active"].includes(status)
    ) {
      fail(400, "Challenge is no longer accepting invitations.");
    }

    const { userId } = req.body;

    if (
      !validId(userId) ||
      String(userId) === String(req.user._id)
    ) {
      fail(400, "Select a valid friend.");
    }

    if (
      !(await areFriends(
        req.user._id,
        userId
      ))
    ) {
      fail(403, "You can only invite your friends.");
    }

    const existing =
      await ChallengeParticipant.findOne({
        challenge: challenge._id,
        user: userId,
      });

    if (
      existing &&
      ["joined", "invited"].includes(existing.status)
    ) {
      fail(409, "Friend is already invited or participating.");
    }

    let invitation;

    if (existing) {
      invitation =
        await ChallengeParticipant.findOneAndUpdate(
          {
            _id: existing._id,
            status: {
              $in: ["declined", "left"],
            },
          },
          {
            $set: {
              status: "invited",
              invitedBy: req.user._id,
              habit: null,
              joinedAt: null,
              leftAt: null,
            },
          },
          { new: true }
        );

      if (!invitation) {
        fail(409, "Membership has changed.");
      }

    } else {
      invitation =
        await ChallengeParticipant.create({
          challenge: challenge._id,
          user: userId,
          invitedBy: req.user._id,
          role: "participant",
          status: "invited",
        });
    }

    await notifyChallengeInvitation({
  challenge,
  invitedUserId: req.body.userId,
  invitedBy: req.user,
  invitation,
});

publish(
  req.body.userId,
  "challenges-updated",
  {
    challengeId: String(challenge._id),
    type: "invitation",
  }
);

    return res.status(201).json({
      message: "Challenge invitation sent.",
      invitation,
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 5. JOIN CHALLENGE
// ==========================================

export async function joinChallenge(req, res) {
  let session;

  try {
    session = await mongoose.startSession();

    let membership;

    await session.withTransaction(async () => {
      const challenge = await findChallenge(
        req.params.id,
        session
      );

      if (
        !(await canViewChallenge(
          challenge,
          req.user._id
        ))
      ) {
        fail(404, "Challenge not found.");
      }

      const status = getChallengeStatus(challenge);

      if (
        !["upcoming", "active"].includes(status)
      ) {
        fail(400, "Challenge is no longer accepting participants.");
      }

      const habit = await findOwnedHabit(
        req.user._id,
        req.body.habitId,
        session
      );

      const existing =
        await ChallengeParticipant.findOne({
          challenge: challenge._id,
          user: req.user._id,
        }).session(session);

      if (existing?.status === "joined") {
        fail(409, "You already joined this challenge.");
      }

      // Serialize competing join operations
      // by writing to the challenge document.

      await Challenge.updateOne(
        { _id: challenge._id },
        { $inc: { __v: 1 } },
        { session }
      );

      const count =
        await ChallengeParticipant.countDocuments({
          challenge: challenge._id,
          status: "joined",
        }).session(session);

      if (count >= challenge.maxParticipants) {
        fail(409, "This challenge is full.");
      }

      if (existing) {
        existing.habit = habit._id;
        existing.status = "joined";
        existing.joinedAt = new Date();
        existing.leftAt = null;

        membership = await existing.save({
          session,
        });

      } else {
        [membership] =
          await ChallengeParticipant.create(
            [
              {
                challenge: challenge._id,
                user: req.user._id,
                habit: habit._id,
                role: "participant",
                status: "joined",
                joinedAt: new Date(),
              },
            ],
            { session }
          );
      }
    });
const joinedChallenge = await Challenge.findById(
  req.params.id
);

if (joinedChallenge && membership) {
  await notifyChallengeJoined({
    challenge: joinedChallenge,
    user: req.user,
    membership,
  });

  publish(
    joinedChallenge.creator,
    "challenges-updated",
    {
      challengeId: String(joinedChallenge._id),
      type: "participant-joined",
    }
  );
}
    return res.json({
      message: "Challenge joined successfully.",
      membership,
    });

  } catch (error) {
    return handleError(res, error);

  } finally {
    if (session) await session.endSession();
  }
}

// ==========================================
// 6. DECLINE INVITATION
// ==========================================

export async function declineInvitation(req, res) {
  try {
    if (!validId(req.params.id)) {
      fail(400, "Invalid challenge ID.");
    }

    const invitation =
      await ChallengeParticipant.findOneAndUpdate(
        {
          challenge: req.params.id,
          user: req.user._id,
          status: "invited",
        },
        {
          $set: {
            status: "declined",
          },
        },
        { new: true }
      );

    if (!invitation) {
      fail(404, "Invitation not found.");
    }

    return res.json({
      message: "Invitation declined.",
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 7. LEAVE CHALLENGE
// ==========================================

export async function leaveChallenge(req, res) {
  try {
    const challenge = await findChallenge(
      req.params.id
    );

    if (
      String(challenge.creator) ===
      String(req.user._id)
    ) {
      fail(
        400,
        "Creators must cancel their challenge instead."
      );
    }

    if (
      !["upcoming", "active"].includes(
        getChallengeStatus(challenge)
      )
    ) {
      fail(400, "This challenge has ended.");
    }

    const membership =
      await ChallengeParticipant.findOneAndUpdate(
        {
          challenge: challenge._id,
          user: req.user._id,
          status: "joined",
        },
        {
          $set: {
            status: "left",
            leftAt: new Date(),
          },
        },
        { new: true }
      );

    if (!membership) {
      fail(404, "Challenge membership not found.");
    }

    return res.json({
      message: "You have left the challenge.",
    });

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 8. CHALLENGE LEADERBOARD
// ==========================================

export async function getLeaderboard(req, res) {
  try {
    const challenge = await findChallenge(
      req.params.id
    );

    if (
      !(await canViewChallenge(
        challenge,
        req.user._id
      ))
    ) {
      fail(404, "Challenge not found.");
    }

    const leaderboard =
      await buildChallengeLeaderboard(
        challenge,
        req.user._id
      );

    return res.json(leaderboard);

  } catch (error) {
    return handleError(res, error);
  }
}

// ==========================================
// 9. CANCEL CHALLENGE
// ==========================================

export async function cancelChallenge(req, res) {
  try {
    const challenge = await findChallenge(
      req.params.id
    );

    if (
      String(challenge.creator) !==
      String(req.user._id)
    ) {
      fail(403, "Only the creator can cancel this challenge.");
    }

    if (
      !["upcoming", "active"].includes(
        getChallengeStatus(challenge)
      )
    ) {
      fail(400, "Challenge has already ended.");
    }

    challenge.status = "cancelled";

    await challenge.save();
    await notifyChallengeCancelled(challenge);

const affectedParticipants =
  await ChallengeParticipant.find({
    challenge: challenge._id,
    status: { $in: ["joined", "invited"] },
  })
    .select("user")
    .lean();

for (const participant of affectedParticipants) {
  publish(
    participant.user,
    "challenges-updated",
    {
      challengeId: String(challenge._id),
      type: "cancelled",
    }
  );
}

    return res.json({
      message: "Challenge cancelled.",
      challenge,
    });

  } catch (error) {
    return handleError(res, error);
  }
}