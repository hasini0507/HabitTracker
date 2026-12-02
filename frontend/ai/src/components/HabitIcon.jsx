import {
  Activity,
  Award,
  Book,
  BookOpen,
  Brain,
  CheckCircle2,
  Coffee,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Laptop,
  Moon,
  Pencil,
  PenLine,
  PhoneOff,
  Smile,
  Sparkles,
  Sunrise,
  Target,
  Trophy,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICONS = {
  sunrise: Sunrise,
  sun: Sunrise,
  bookopen: BookOpen,
  "book-open": BookOpen,
  book: Book,
  reading: BookOpen,
  read: BookOpen,
  smartphoneoff: PhoneOff,
  "smartphone-off": PhoneOff,
  phoneoff: PhoneOff,
  "phone-off": PhoneOff,
  dumbbell: Dumbbell,
  gym: Dumbbell,
  workout: Dumbbell,
  droplet: Droplets,
  droplets: Droplets,
  water: Droplets,
  flame: Flame,
  fire: Flame,
  heart: Heart,
  health: Heart,
  moon: Moon,
  sleep: Moon,
  pen: PenLine,
  pencil: Pencil,
  penline: PenLine,
  "pen-line": PenLine,
  sparkles: Sparkles,
  sparkle: Sparkles,
  target: Target,
  goal: Target,
  utensils: Utensils,
  food: Utensils,
  wallet: Wallet,
  finance: Wallet,
  brain: Brain,
  mind: Brain,
  activity: Activity,
  exercise: Activity,
  coffee: Coffee,
  zap: Zap,
  smile: Smile,
  award: Award,
  trophy: Trophy,
  footprints: Footprints,
  walk: Footprints,
  running: Footprints,
  laptop: Laptop,
  code: Laptop,
  check: CheckCircle2,
  checkcircle: CheckCircle2,
};

const isEmoji = (value) => /\p{Extended_Pictographic}/u.test(value);

const normalizeKey = (str) =>
  str
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[_ ]+/g, "-");

export default function HabitIcon({ icon, size = 20, className = "" }) {
  const value = typeof icon === "string" ? icon.trim() : "";

  if (value && isEmoji(value)) {
    return <span className={`leading-none ${className}`} aria-hidden="true">{value}</span>;
  }

  const key = normalizeKey(value);
  const Icon = ICONS[key] || ICONS[key.replace(/-/g, "")] || Target;
  return <Icon size={size} strokeWidth={2} className={className} aria-hidden="true" />;
}

