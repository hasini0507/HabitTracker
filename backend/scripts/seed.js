import "dotenv/config";
import { subDays, format } from "date-fns";
import { connectDatabase } from "../config/db.js";
import User from "../models/User.js";
import Habit from "../models/Habit.js";
import HabitLog from "../models/HabitLog.js";

const specs = [["Drink 2L of water", "Health", "💧", "#0ea5e9", .92], ["Morning run", "Fitness", "🏃", "#ef4444", .65], ["Read 20 minutes", "Learning", "📚", "#6366f1", .78], ["Meditate", "Mindfulness", "🧘", "#8b5cf6", .55], ["Journal", "Mindfulness", "✍️", "#ec4899", .6]];
try { await connectDatabase(); const email = "demo@example.com"; await HabitLog.deleteMany({}); await Habit.deleteMany({}); await User.deleteOne({ email }); const user = await User.create({ name: "Demo User", email, password: "demo1234", avatar: "D" }); const habits = await Habit.insertMany(specs.map(([name, category, icon, color], order) => ({ user: user._id, name, category, icon, color, order, targetDays: 7 }))); const logs = []; for (let i = 0; i < 90; i += 1) { const day = subDays(new Date(), i); const date = format(day, "yyyy-MM-dd"); habits.forEach((habit, index) => { const probability = specs[index][4] * ((day.getDay() === 0 || day.getDay() === 6) && index === 1 ? .45 : 1); if ((Math.sin(i * 97 + index * 13) + 1) / 2 < probability) logs.push({ user: user._id, habit: habit._id, completedDate: date }); }); } await HabitLog.insertMany(logs); console.log(`Seeded ${user.email} / demo1234 with ${habits.length} habits and ${logs.length} logs.`); } catch (error) { console.error(error); process.exitCode = 1; } finally { process.exit(); }
