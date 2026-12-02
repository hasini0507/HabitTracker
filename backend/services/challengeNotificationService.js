import Notification from "../models/Notification.js";
import ChallengeParticipant from "../models/ChallengeParticipant.js";

export async function notifyChallenge({
  userId,
  challenge,
  event,
  title,
  message,
  actorId = null,
  eventId = null,
}) {
  try {
    const dedupeKey = [
      "challenge",
      challenge._id,
      event,
      eventId || actorId || "system",
    ].join(":");

    await Notification.updateOne(
      {
        user: userId,
        dedupeKey,
      },
      {
        $setOnInsert: {
          user: userId,
          type: "challenge",
          title,
          message,
          priority: "normal",
          isRead: false,
          readAt: null,
          actionUrl: "/friends#social-challenges",
          dedupeKey,

          metadata: {
            challengeId: String(challenge._id),
            challengeTitle: challenge.title,
            challengeEvent: event,
            actorId: actorId
              ? String(actorId)
              : null,
          },
        },
      },
      {
        upsert: true,
        runValidators: true,
      }
    );
  } catch (error) {
    if (error.code !== 11000) {
      console.error(
        "[Challenge Notification]",
        error.message
      );
    }
  }
}

export async function notifyChallengeInvitation({
  challenge,
  invitedUserId,
  invitedBy,
  invitation,
}) {
  return notifyChallenge({
    userId: invitedUserId,
    challenge,
    event: "invitation",
    eventId: invitation.updatedAt.toISOString(),
    actorId: invitedBy._id,
    title: "New challenge invitation 🏆",
    message: `${invitedBy.name} invited you to join "${challenge.title}".`,
  });
}

export async function notifyChallengeJoined({
  challenge,
  user,
  membership,
}) {
  if (
    String(challenge.creator) === String(user._id)
  ) {
    return;
  }

  return notifyChallenge({
    userId: challenge.creator,
    challenge,
    event: "joined",
    eventId: membership.joinedAt.toISOString(),
    actorId: user._id,
    title: "New challenge participant",
    message: `${user.name} joined your challenge "${challenge.title}".`,
  });
}

export async function notifyChallengeCancelled(
  challenge
) {
  try {
    const participants =
      await ChallengeParticipant.find({
        challenge: challenge._id,
        status: { $in: ["joined", "invited"] },
        user: { $ne: challenge.creator },
      })
        .select("user")
        .lean();

    await Promise.allSettled(
      participants.map((participant) =>
        notifyChallenge({
          userId: participant.user,
          challenge,
          event: "cancelled",
          title: "Challenge cancelled",
          message: `The challenge "${challenge.title}" has been cancelled by its creator.`,
        })
      )
    );
  } catch (error) {
    console.error(
      "[Challenge Cancellation Notification]",
      error.message
    );
  }
}