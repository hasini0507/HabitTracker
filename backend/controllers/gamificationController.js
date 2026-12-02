import {
  getGamificationProfile,
} from "../services/gamificationService.js";

export async function getGamification(req, res) {
  try {
    const profile =
      await getGamificationProfile(req.user);

    res.set("Cache-Control", "no-store");

    return res.json(profile);
  } catch (error) {
    console.error(
      "[Gamification]",
      error.message
    );

    return res.status(500).json({
      message:
        "Unable to load achievements and rewards.",
    });
  }
}