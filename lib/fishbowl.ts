export type BowlStage = {
  index: number; // 0..5
  name: string;
  minActivations: number;
  maxActivations: number | null;
  subtitle: string;
  creatures: string[];
};

export const BOWL_STAGES: BowlStage[] = [
  {
    index: 0,
    name: "Quiet Bowl",
    minActivations: 0,
    maxActivations: 0,
    subtitle: "Log your first expense to welcome your first fish.",
    creatures: [],
  },
  {
    index: 1,
    name: "Goldfish Splash",
    minActivations: 1,
    maxActivations: 3,
    subtitle: "A cheerful goldfish moved in and started exploring.",
    creatures: ["Goldfish"],
  },
  {
    index: 2,
    name: "Dynamic Duo",
    minActivations: 4,
    maxActivations: 7,
    subtitle: "Your goldfish grew bigger and a blue tang joined the swim.",
    creatures: ["Goldfish", "Blue Tang"],
  },
  {
    index: 3,
    name: "Electric Eel!",
    minActivations: 8,
    maxActivations: 13,
    subtitle: "Zap! A glowing electric eel is cruising through your bowl.",
    creatures: ["Goldfish", "Blue Tang", "Electric Eel"],
  },
  {
    index: 4,
    name: "Tortoise Lagoon",
    minActivations: 14,
    maxActivations: 21,
    subtitle: "A friendly tortoise paddled in to chill with the crew.",
    creatures: ["Goldfish", "Blue Tang", "Electric Eel", "Tortoise"],
  },
  {
    index: 5,
    name: "Full Reef Party",
    minActivations: 22,
    maxActivations: null,
    subtitle: "Big fish, crackling eel, happy tortoise, and golden bubbles!",
    creatures: ["Big Goldfish", "Blue Tang", "Electric Eel", "Tortoise", "Coral Reef"],
  },
];

export type StreakDay = {
  date: string; // "YYYY-MM-DD"
  label: string; // "M", "T", ...
  active: boolean;
  isToday: boolean;
};

export type MonthlyFishBowlData = {
  monthLabel: string;
  activations: number;
  activeDays: number;
  txCount: number;
  currentStreak: number;
  longestStreak: number;
  stage: BowlStage;
  nextStage: BowlStage | null;
  activationsToNext: number;
  recentDays: StreakDay[];
};

const SHORT_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeMonthlyFishBowl(input: {
  month: string; // "YYYY-MM"
  today: string; // "YYYY-MM-DD"
  dates: string[]; // transaction dates in this month ("YYYY-MM-DD")
}): MonthlyFishBowlData {
  const { month, today, dates } = input;
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const monthLabel = new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });

  const dayCounts = new Map<string, number>();
  for (const raw of dates) {
    const day = raw.slice(0, 10);
    if (day.startsWith(month)) {
      dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
    }
  }

  const activeDayList = Array.from(dayCounts.keys()).sort();
  const activeDays = activeDayList.length;
  const txCount = dates.length;

  // 1 activation per active day + 1 bonus activation if 2+ logs on that day
  let activations = 0;
  for (const count of dayCounts.values()) {
    activations += count >= 2 ? 2 : 1;
  }

  let longestStreak = 0;
  let running = 0;
  let prevTime: number | null = null;
  for (const day of activeDayList) {
    const t = parseUtcDate(day).getTime();
    if (prevTime !== null && t - prevTime === 86_400_000) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevTime = t;
  }

  let currentStreak = 0;
  const anchor = today.startsWith(month) ? parseUtcDate(today) : parseUtcDate(`${month}-01`);
  const anchorStr = formatUtcDate(anchor);
  const yesterday = new Date(anchor.getTime() - 86_400_000);
  const yesterdayStr = formatUtcDate(yesterday);

  let cursor: Date | null = null;
  if (dayCounts.has(anchorStr)) {
    cursor = anchor;
  } else if (yesterdayStr.startsWith(month) && dayCounts.has(yesterdayStr)) {
    cursor = yesterday;
  }

  while (cursor) {
    const key = formatUtcDate(cursor);
    if (!key.startsWith(month) || !dayCounts.has(key)) break;
    currentStreak += 1;
    cursor = new Date(cursor.getTime() - 86_400_000);
  }

  const todayDate = parseUtcDate(today);
  const recentDays: StreakDay[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(todayDate.getTime() - offset * 86_400_000);
    const key = formatUtcDate(d);
    recentDays.push({
      date: key,
      label: SHORT_WEEKDAYS[d.getUTCDay()],
      active: dayCounts.has(key),
      isToday: offset === 0,
    });
  }

  let stage = BOWL_STAGES[0];
  for (const s of BOWL_STAGES) {
    if (activations >= s.minActivations) {
      stage = s;
    }
  }
  const nextStage = BOWL_STAGES[stage.index + 1] ?? null;
  const activationsToNext = nextStage ? Math.max(0, nextStage.minActivations - activations) : 0;

  return {
    monthLabel,
    activations,
    activeDays,
    txCount,
    currentStreak,
    longestStreak,
    stage,
    nextStage,
    activationsToNext,
    recentDays,
  };
}
