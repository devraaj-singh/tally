export type PlantStage = {
  index: number; // 0..5
  name: string;
  minActivations: number;
  maxActivations: number | null; // null for max stage
  subtitle: string;
};

export const PLANT_STAGES: PlantStage[] = [
  {
    index: 0,
    name: "Dormant Seed",
    minActivations: 0,
    maxActivations: 0,
    subtitle: "Log your first expense to plant this month's seed.",
  },
  {
    index: 1,
    name: "First Sprout",
    minActivations: 1,
    maxActivations: 3,
    subtitle: "A tiny green shoot broke through the soil.",
  },
  {
    index: 2,
    name: "Leafy Seedling",
    minActivations: 4,
    maxActivations: 7,
    subtitle: "Fresh leaves are unfurling with every check-in.",
  },
  {
    index: 3,
    name: "Growing Sapling",
    minActivations: 8,
    maxActivations: 13,
    subtitle: "Strong roots and a steady habit are taking shape.",
  },
  {
    index: 4,
    name: "Lush Tree",
    minActivations: 14,
    maxActivations: 21,
    subtitle: "A thriving canopy — your monthly streak is shining.",
  },
  {
    index: 5,
    name: "Blooming Forest",
    minActivations: 22,
    maxActivations: null,
    subtitle: "Full bloom! Golden blossoms celebrate your consistency.",
  },
];

export type StreakDay = {
  date: string; // "YYYY-MM-DD"
  label: string; // "M", "T", ...
  active: boolean;
  isToday: boolean;
};

export type MonthlyPlantData = {
  monthLabel: string;
  activations: number; // active days + bonus logs capped per day
  activeDays: number;
  txCount: number;
  currentStreak: number;
  longestStreak: number;
  stage: PlantStage;
  nextStage: PlantStage | null;
  stageProgressPct: number;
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

export function computeMonthlyPlant(input: {
  month: string; // "YYYY-MM"
  today: string; // "YYYY-MM-DD"
  dates: string[]; // transaction dates in this month ("YYYY-MM-DD")
}): MonthlyPlantData {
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

  // Each active day grants 1 base activation; logging 2+ entries on a day grants +1 bonus (max 2/day)
  // so the plant visibly responds to activity while still rewarding multi-day streaks.
  let activations = 0;
  for (const count of dayCounts.values()) {
    activations += count >= 2 ? 2 : 1;
  }

  // Longest streak within the month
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

  // Current streak ending today (or yesterday if user hasn't logged yet today)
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

  // Last 7 days ending at `today` (for visual streak dots)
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

  // Determine current plant stage
  let stage = PLANT_STAGES[0];
  for (const s of PLANT_STAGES) {
    if (activations >= s.minActivations) {
      stage = s;
    }
  }
  const nextStage = PLANT_STAGES[stage.index + 1] ?? null;

  let stageProgressPct = 100;
  let activationsToNext = 0;
  if (nextStage) {
    const span = Math.max(1, nextStage.minActivations - stage.minActivations);
    const gained = Math.max(0, activations - stage.minActivations);
    stageProgressPct = Math.min(100, Math.round((gained / span) * 100));
    activationsToNext = Math.max(0, nextStage.minActivations - activations);
  }

  return {
    monthLabel,
    activations,
    activeDays,
    txCount,
    currentStreak,
    longestStreak,
    stage,
    nextStage,
    stageProgressPct,
    activationsToNext,
    recentDays,
  };
}
