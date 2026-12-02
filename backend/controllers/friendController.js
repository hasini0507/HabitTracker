import mongoose from "mongoose";
import { startOfWeek, endOfWeek, format } from "date-fns";

import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";
import HabitLog from "../models/HabitLog.js";
import Message from "../models/Message.js";

import {
  publish,
  revokeConversation,
  subscribe,
} from "../utils/realtime.js";

// ==========================================
// HELPERS
// ==========================================

const validId = mongoose.isValidObjectId;

const id = (value) =>
  String(value?._id ?? value ?? "");

const profile = (user) => ({
  _id: user._id,
  username: user.username,
  name: user.name,
  avatar: user.avatar,
});

async function relationship(a, b) {
  return FriendRequest.findOne({
    $or: [
      { from: a, to: b },
      { from: b, to: a },
    ],
  });
}

async function friendsOnly(a, b) {
  const relation = await relationship(a, b);

  return relation?.status === "accepted";
}

function handleError(res, error, operation) {
  console.error(
    `[Friends] ${operation}:`,
    error.message
  );

  if (error.code === 11000) {
    return res.status(409).json({
      message: "This record already exists.",
    });
  }

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      message: "Invalid request data.",
    });
  }

  return res.status(500).json({
    message: `Unable to ${operation}. Please try again.`,
  });
}

// ==========================================
// 1. SET USERNAME
// ==========================================

export async function setUsername(req, res) {
  try {
    const username =
      typeof req.body.username === "string"
        ? req.body.username.trim().toLowerCase()
        : "";

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return res.status(400).json({
        message:
          "Use 3–24 lowercase letters, numbers, or underscores.",
      });
    }

    const existing = await User.exists({
      username,
      _id: { $ne: req.user._id },
    });

    if (existing) {
      return res.status(409).json({
        message: "That username is already taken.",
      });
    }

    req.user.username = username;

    await req.user.save();

    return res.json({
      user: req.user,
    });

  } catch (error) {
    return handleError(
      res,
      error,
      "save username"
    );
  }
}

// ==========================================
// 2. SEARCH USERS
// ==========================================

export async function search(req, res) {
  try {
    const q =
      typeof req.query.q === "string"
        ? req.query.q.trim().toLowerCase()
        : "";

    if (!q) {
      return res.json([]);
    }

    const escapedQuery = q
      .slice(0, 100)
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const people = await User.find({
      username: {
        $regex: escapedQuery,
        $options: "i",
      },

      _id: {
        $ne: req.user._id,
      },
    })
      .select("name username avatar")
      .limit(20);

    const peopleIds = people.map(
      (person) => person._id
    );

    const relations = await FriendRequest.find({
      $or: [
        {
          from: req.user._id,
          to: { $in: peopleIds },
        },
        {
          to: req.user._id,
          from: { $in: peopleIds },
        },
      ],
    });

    const results = people.map((person) => {
      const relation = relations.find(
        (row) =>
          id(row.from) === id(person._id) ||
          id(row.to) === id(person._id)
      );

      let action = "add";

      if (relation?.status === "accepted") {
        action = "message";

      } else if (
        relation &&
        id(relation.to) === id(req.user._id)
      ) {
        action = "accept";

      } else if (relation) {
        action = "sent";
      }

      return {
        ...profile(person),
        action,
        requestId: relation?._id || null,
      };
    });

    return res.json(results);

  } catch (error) {
    return handleError(
      res,
      error,
      "search users"
    );
  }
}

// ==========================================
// 3. SEND FRIEND REQUEST
// ==========================================

export async function sendRequest(req, res) {
  try {
    const target = req.body.userId;

    if (!validId(target)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    if (id(target) === id(req.user._id)) {
      return res.status(400).json({
        message: "You cannot add yourself.",
      });
    }

    const targetExists = await User.exists({
      _id: target,
    });

    if (!targetExists) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    const existing = await relationship(
      req.user._id,
      target
    );

    if (existing?.status === "accepted") {
      return res.status(409).json({
        message: "You are already friends.",
      });
    }

    if (existing) {
      return res.status(409).json({
        message:
          id(existing.to) === id(req.user._id)
            ? "They already sent you a request. Accept it instead."
            : "Friend request already sent.",
      });
    }

    const request = await FriendRequest.create({
      from: req.user._id,
      to: target,
      status: "pending",
    });

    publish(target, "friends-updated", {
      type: "request",
    });

    publish(req.user._id, "friends-updated", {
      type: "request-sent",
    });

    return res.status(201).json({
      message: "Friend request sent successfully.",
      request,
    });

  } catch (error) {
    return handleError(
      res,
      error,
      "send friend request"
    );
  }
}

// ==========================================
// 4. ACCEPT FRIEND REQUEST
// ==========================================

export async function acceptRequest(req, res) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid friend request ID.",
      });
    }

    const request =
      await FriendRequest.findOneAndUpdate(
        {
          _id: req.params.id,
          to: req.user._id,
          status: "pending",
        },
        {
          $set: {
            status: "accepted",
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found.",
      });
    }

    publish(request.from, "friends-updated", {
      type: "accepted",
    });

    publish(request.to, "friends-updated", {
      type: "accepted",
    });

    return res.json({
      message: "Friend request accepted.",
      request,
    });

  } catch (error) {
    return handleError(
      res,
      error,
      "accept friend request"
    );
  }
}

// ==========================================
// 5. DECLINE FRIEND REQUEST
// ==========================================

export async function declineRequest(req, res) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid friend request ID.",
      });
    }

    const request =
      await FriendRequest.findOneAndDelete({
        _id: req.params.id,
        to: req.user._id,
        status: "pending",
      });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found.",
      });
    }

    publish(request.from, "friends-updated", {
      type: "declined",
    });

    publish(request.to, "friends-updated", {
      type: "declined",
    });

    return res.status(204).end();

  } catch (error) {
    return handleError(
      res,
      error,
      "decline friend request"
    );
  }
}

// ==========================================
// 6. CANCEL SENT FRIEND REQUEST
// ==========================================

export async function cancelRequest(req, res) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid friend request ID.",
      });
    }

    const request =
      await FriendRequest.findOneAndDelete({
        _id: req.params.id,
        from: req.user._id,
        status: "pending",
      });

    if (!request) {
      return res.status(404).json({
        message: "Pending request not found.",
      });
    }

    publish(request.to, "friends-updated", {
      type: "cancelled",
    });

    publish(request.from, "friends-updated", {
      type: "cancelled",
    });

    return res.status(204).end();

  } catch (error) {
    return handleError(
      res,
      error,
      "cancel friend request"
    );
  }
}

// ==========================================
// 7. REMOVE FRIEND
// ==========================================

export async function removeFriend(req, res) {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid friendship ID.",
      });
    }

    const request =
      await FriendRequest.findOneAndDelete({
        _id: req.params.id,
        status: "accepted",

        $or: [
          { from: req.user._id },
          { to: req.user._id },
        ],
      });

    if (!request) {
      return res.status(404).json({
        message: "Friendship not found.",
      });
    }

    revokeConversation(
      request.from,
      request.to
    );

    publish(request.from, "friends-updated", {
      type: "removed",
    });

    publish(request.to, "friends-updated", {
      type: "removed",
    });

    return res.status(204).end();

  } catch (error) {
    return handleError(
      res,
      error,
      "remove friend"
    );
  }
}

// ==========================================
// 8. FRIENDS OVERVIEW
// ==========================================

export async function overview(req, res) {
  try {
    const userId = req.user._id;

    const rows = await FriendRequest.find({
      $or: [
        { from: userId },
        { to: userId },
      ],
    })
      .populate("from to", "name username avatar")
      .sort({ createdAt: -1 });

    // Ignore relationships with deleted users.

    const validRows = rows.filter(
      (row) => row.from && row.to
    );

    // Accepted friendships.

    const friends = validRows
      .filter(
        (row) => row.status === "accepted"
      )
      .map((row) => {
        const other =
          id(row.from) === id(userId)
            ? row.to
            : row.from;

        return {
          requestId: row._id,
          ...profile(other),
        };
      });

    // Incoming friend requests.

    const incoming = validRows
      .filter(
        (row) =>
          row.status === "pending" &&
          id(row.to) === id(userId)
      )
      .map((row) => ({
        requestId: row._id,
        ...profile(row.from),
      }));

    // Outgoing friend requests.

    const outgoing = validRows
      .filter(
        (row) =>
          row.status === "pending" &&
          id(row.from) === id(userId)
      )
      .map((row) => ({
        requestId: row._id,
        ...profile(row.to),
      }));

    // Count unread messages.

    const unreadBySender =
      await Message.aggregate([
        {
          $match: {
            recipient: userId,
            readAt: null,
          },
        },
        {
          $group: {
            _id: "$sender",
            count: { $sum: 1 },
          },
        },
      ]);

    const unreadMap = new Map(
      unreadBySender.map((row) => [
        id(row._id),
        row.count,
      ])
    );

    const friendsWithUnread = friends.map(
      (friend) => ({
        ...friend,
        unread:
          unreadMap.get(id(friend._id)) || 0,
      })
    );

    const unread = friendsWithUnread.reduce(
      (total, friend) =>
        total + friend.unread,
      0
    );

    return res.json({
      friends: friendsWithUnread,
      incoming,
      outgoing,
      unread,
    });

  } catch (error) {
    return handleError(
      res,
      error,
      "load friends and requests"
    );
  }
}

// ==========================================
// 9. WEEKLY FRIENDS LEADERBOARD
// ==========================================

export async function leaderboard(req, res) {
  try {
    const userId = req.user._id;

    const accepted = await FriendRequest.find({
      status: "accepted",

      $or: [
        { from: userId },
        { to: userId },
      ],
    });

    const ids = [
      userId,

      ...accepted.map((row) =>
        id(row.from) === id(userId)
          ? row.to
          : row.from
      ),
    ];

    const now = new Date();

    const start = format(
      startOfWeek(now, {
        weekStartsOn: 1,
      }),
      "yyyy-MM-dd"
    );

    const end = format(
      endOfWeek(now, {
        weekStartsOn: 1,
      }),
      "yyyy-MM-dd"
    );

    const today = format(now, "yyyy-MM-dd");

    const scores = await HabitLog.aggregate([
      {
        $match: {
          user: { $in: ids },

          completed: true,

          completedDate: {
            $gte: start,
            $lte: today,
          },
        },
      },

      {
        $group: {
          _id: {
            user: "$user",
            day: "$completedDate",
          },
        },
      },

      {
        $group: {
          _id: "$_id.user",
          points: { $sum: 1 },
        },
      },
    ]);

    const scoreByUser = new Map(
      scores.map((score) => [
        id(score._id),
        score.points,
      ])
    );

    const people = await User.find({
      _id: { $in: ids },
    }).select("name username avatar");

    const entries = people
      .map((person) => ({
        ...profile(person),

        points:
          scoreByUser.get(id(person._id)) || 0,

        isYou:
          id(person._id) === id(userId),
      }))
      .sort(
        (a, b) =>
          b.points - a.points ||
          (a.username || a.name || "")
            .localeCompare(
              b.username || b.name || ""
            )
      );

    let rank = 0;
    let previous = null;

    entries.forEach((entry, index) => {
      if (entry.points !== previous) {
        rank = index + 1;
      }

      entry.rank = rank;

      previous = entry.points;
    });

    return res.json({
      start,
      end,
      timezone: "Server calendar",
      entries,
    });

  } catch (error) {
    return handleError(
      res,
      error,
      "load leaderboard"
    );
  }
}

// ==========================================
// 10. GET CONVERSATION MESSAGES
// ==========================================

export async function messages(req, res) {
  try {
    const other = req.params.userId;

    if (
      !validId(other) ||
      !(await friendsOnly(
        req.user._id,
        other
      ))
    ) {
      return res.status(403).json({
        message:
          "Only friends can access this conversation.",
      });
    }

    // Retrieve the latest 200 messages.

    const history = await Message.find({
      $or: [
        {
          sender: req.user._id,
          recipient: other,
        },
        {
          sender: other,
          recipient: req.user._id,
        },
      ],
    })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(200);

    // Display messages in chronological order.

    history.reverse();

    await Message.updateMany(
      {
        sender: other,
        recipient: req.user._id,
        readAt: null,
      },
      {
        $set: {
          readAt: new Date(),
        },
      }
    );

    publish(other, "messages-read", {
      by: id(req.user._id),
    });

    return res.json(history);

  } catch (error) {
    return handleError(
      res,
      error,
      "load messages"
    );
  }
}

// ==========================================
// 11. SEND MESSAGE
// ==========================================

export async function sendMessage(req, res) {
  try {
    const other = req.params.userId;

    const body =
      typeof req.body.body === "string"
        ? req.body.body.trim()
        : "";

    if (!body || body.length > 2000) {
      return res.status(400).json({
        message:
          "Message must be between 1 and 2,000 characters.",
      });
    }

    if (
      !validId(other) ||
      !(await friendsOnly(
        req.user._id,
        other
      ))
    ) {
      return res.status(403).json({
        message:
          "Only friends can message each other.",
      });
    }

    const message = await Message.create({
      sender: req.user._id,
      recipient: other,
      body,
    });

    publish(other, "message", message);

    publish(
      req.user._id,
      "message",
      message
    );

    return res.status(201).json(message);

  } catch (error) {
    return handleError(
      res,
      error,
      "send message"
    );
  }
}

// ==========================================
// 12. REAL-TIME EVENT STREAM
// ==========================================

export async function stream(req, res) {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  res.flushHeaders();

  res.write(": connected\n\n");

  const unsubscribe = subscribe(
    req.user._id,
    res
  );

  const keepAlive = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(": keepalive\n\n");
    }
  }, 25000);

  res.once("close", () => {
    clearInterval(keepAlive);
    unsubscribe();
  });
}