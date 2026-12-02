import CHALLENGE_ACHIEVEMENTS from "./challengeAchievements.js";

const achievement = (
  key,
  name,
  description,
  icon,
  category,
  metric,
  requirement,
  color = "#f59e0b"
) => ({
  key,
  name,
  description,
  icon,
  category,
  metric,
  requirement,
  color,
  xp: 50,
});

export const ACHIEVEMENTS = [
  achievement(
    "first_completion",
    "First Step",
    "Complete your first habit.",
    "🌱",
    "habits",
    "completions",
    1
  ),

  achievement(
    "ten_completions",
    "Getting Started",
    "Complete 10 habits.",
    "⭐",
    "habits",
    "completions",
    10
  ),

  achievement(
    "fifty_completions",
    "Habit Builder",
    "Complete 50 habits.",
    "💪",
    "habits",
    "completions",
    50
  ),

  achievement(
    "hundred_completions",
    "Century Club",
    "Complete 100 habits.",
    "💯",
    "habits",
    "completions",
    100
  ),

  achievement(
    "five_hundred_completions",
    "Habit Master",
    "Complete 500 habits.",
    "👑",
    "habits",
    "completions",
    500
  ),

  achievement(
    "streak_3",
    "Momentum",
    "Maintain a 3-day activity streak.",
    "🔥",
    "streaks",
    "longestStreak",
    3
  ),

  achievement(
    "streak_7",
    "Weekly Warrior",
    "Maintain a 7-day activity streak.",
    "⚡",
    "streaks",
    "longestStreak",
    7
  ),

  achievement(
    "streak_30",
    "Consistency King",
    "Maintain a 30-day activity streak.",
    "💎",
    "streaks",
    "longestStreak",
    30
  ),

  achievement(
    "streak_100",
    "Legend",
    "Maintain a 100-day activity streak.",
    "🚀",
    "streaks",
    "longestStreak",
    100
  ),

  achievement(
    "first_perfect_day",
    "Perfect Day",
    "Complete every daily habit in one day.",
    "🌟",
    "consistency",
    "perfectDays",
    1
  ),

  achievement(
    "ten_perfect_days",
    "Perfectionist",
    "Achieve 10 perfect days.",
    "🎖️",
    "consistency",
    "perfectDays",
    10
  ),

  achievement(
    "first_friend",
    "Better Together",
    "Make your first friend.",
    "🤝",
    "social",
    "friends",
    1
  ),

  achievement(
    "five_friends",
    "Social Butterfly",
    "Make five friends.",
    "🦋",
    "social",
    "friends",
    5
  ),

  achievement(
    "first_goal",
    "Goal Getter",
    "Complete your first AI goal plan.",
    "🎯",
    "goals",
    "goalsCompleted",
    1
  ),

  ...CHALLENGE_ACHIEVEMENTS.map((item) => ({
    ...item,
    xp: 50,
  })),
];

export default ACHIEVEMENTS;