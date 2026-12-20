export type RecapTransaction = {
  amountCents: number;
  categoryName: string;
  categoryEmoji: string | null;
  date: string; // "YYYY-MM-DD"
  note: string | null;
};

export type RecapCategory = {
  name: string;
  emoji: string | null;
  color: string | null;
  totalCents: number;
  monthlyBudgetCents: number | null;
};

export type RecapBadge = {
  id: string;
  title: string;
  description: string;
  icon: "sparkles" | "flame" | "shield" | "piggy" | "trophy" | "leaf";
  unlocked: boolean;
  xpBonus: number;
};

export type RecapGrade = "S" | "A" | "B" | "C" | "New";

export type MonthlyRecapData = {
  month: string;
  monthLabel: string;
  totalCents: number;
  prevMonthTotalCents: number;
  deltaPct: number | null;
  txCount: number;
  daysInMonth: number;
  elapsedDays: number;
  activeDays: number;
  noSpendDays: number;
  longestStreak: number;
  avgPerDayCents: number;
  savingsAddedCents: number;
  budgetsTracked: number;
  budgetsUnder: number;
  topCategory: {
    name: string;
    emoji: string | null;
    color: string | null;
    totalCents: number;
    sharePct: number;
  } | null;
  biggestPurchase: {
    amountCents: number;
    categoryName: string;
    note: string | null;
    date: string;
  } | null;
  xp: number;
  level: number;
  levelTitle: string;
  levelProgressPct: number;
  nextLevelXp: number;
  grade: RecapGrade;
  persona: string;
  headline: string;
  badges: RecapBadge[];
};

const LEVEL_TITLES = [
  "Penny Scout",
  "Habit Builder",
  "Budget Ranger",
  "Vault Keeper",
  "Flow Master",
  "Tally Legend",
];

function daysInCalendarMonth(month: string): number {
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  return new Date(Date.UTC(year, mon, 0)).getUTCDate();
}

function computeElapsedDays(month: string, today: string, daysInMonth: number): number {
  const todayMonth = today.slice(0, 7);
  if (month === todayMonth) {
    const day = Number(today.slice(8, 10));
    return Math.max(1, Math.min(daysInMonth, day));
  }
  if (month > todayMonth) return 1;
  return daysInMonth;
}

function computeLongestStreak(dates: string[]): number {
  const uniqueDays = Array.from(
    new Set(
      dates
        .map((d) => Number(d.slice(8, 10)))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 31),
    ),
  ).sort((a, b) => a - b);

  let best = 0;
  let current = 0;
  let prev = -1;
  for (const day of uniqueDays) {
    if (day === prev + 1) {
      current += 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prev = day;
  }
  return best;
}

export function computeMonthlyRecap(input: {
  month: string;
  today: string;
  transactions: RecapTransaction[];
  prevMonthTotalCents: number;
  categoryBreakdown: RecapCategory[];
  savingsAddedCents: number;
}): MonthlyRecapData {
  const { month, today, transactions, prevMonthTotalCents, categoryBreakdown, savingsAddedCents } =
    input;

  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const monthLabel = new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const daysInMonth = daysInCalendarMonth(month);
  const elapsedDays = computeElapsedDays(month, today, daysInMonth);
  const txCount = transactions.length;
  const totalCents = transactions.reduce((sum, t) => sum + t.amountCents, 0);

  const uniqueDaySet = new Set(transactions.map((t) => t.date.slice(0, 10)));
  const activeDays = uniqueDaySet.size;
  const noSpendDays = Math.max(0, elapsedDays - activeDays);
  const longestStreak = computeLongestStreak(transactions.map((t) => t.date));
  const avgPerDayCents = elapsedDays > 0 ? Math.round(totalCents / elapsedDays) : 0;

  const deltaPct =
    prevMonthTotalCents > 0
      ? Math.round(((totalCents - prevMonthTotalCents) / prevMonthTotalCents) * 100)
      : null;

  const nonZeroCats = categoryBreakdown
    .filter((c) => c.totalCents > 0)
    .sort((a, b) => b.totalCents - a.totalCents);

  const topCat = nonZeroCats[0] ?? null;
  const topCategory = topCat
    ? {
        name: topCat.name,
        emoji: topCat.emoji,
        color: topCat.color,
        totalCents: topCat.totalCents,
        sharePct: totalCents > 0 ? Math.round((topCat.totalCents / totalCents) * 100) : 0,
      }
    : null;

  let biggestPurchase: MonthlyRecapData["biggestPurchase"] = null;
  for (const tx of transactions) {
    if (!biggestPurchase || tx.amountCents > biggestPurchase.amountCents) {
      biggestPurchase = {
        amountCents: tx.amountCents,
        categoryName: tx.categoryName,
        note: tx.note,
        date: tx.date,
      };
    }
  }

  const budgeted = categoryBreakdown.filter(
    (c) => c.monthlyBudgetCents !== null && c.monthlyBudgetCents > 0,
  );
  const budgetsTracked = budgeted.length;
  const budgetsUnder = budgeted.filter(
    (c) => c.totalCents <= (c.monthlyBudgetCents ?? 0),
  ).length;

  const badges: RecapBadge[] = [
    {
      id: "first-log",
      title: "First Log",
      description: "Tracked at least 1 expense this month",
      icon: "sparkles",
      unlocked: txCount >= 1,
      xpBonus: 50,
    },
    {
      id: "streak-spark",
      title: "Streak Spark",
      description: "Logged expenses 3+ days in a row",
      icon: "flame",
      unlocked: longestStreak >= 3,
      xpBonus: 120,
    },
    {
      id: "no-spend-ninja",
      title: "No-Spend Ninja",
      description: "Hit 5+ zero-spend days this month",
      icon: "leaf",
      unlocked: txCount >= 1 && noSpendDays >= 5,
      xpBonus: 100,
    },
    {
      id: "budget-keeper",
      title: "Budget Keeper",
      description: "Kept every budgeted category under limit",
      icon: "shield",
      unlocked: budgetsTracked > 0 && budgetsUnder === budgetsTracked,
      xpBonus: 150,
    },
    {
      id: "goal-booster",
      title: "Goal Booster",
      description: "Added money to a savings goal this month",
      icon: "piggy",
      unlocked: savingsAddedCents > 0,
      xpBonus: 130,
    },
    {
      id: "beat-last-month",
      title: "Trimmed the Tab",
      description: "Spent less than the previous month",
      icon: "trophy",
      unlocked: prevMonthTotalCents > 0 && totalCents < prevMonthTotalCents,
      xpBonus: 150,
    },
  ];

  // Gamified XP calculation
  const loggingXp = Math.min(txCount * 15, 225);
  const streakXp = longestStreak * 20;
  const noSpendXp = txCount > 0 ? Math.min(noSpendDays * 10, 120) : 0;
  const badgeXp = badges.reduce((sum, b) => sum + (b.unlocked ? b.xpBonus : 0), 0);
  const xp = loggingXp + streakXp + noSpendXp + badgeXp;

  // Level every 250 XP
  const XP_PER_LEVEL = 250;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const levelTitle = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  const currentLevelXp = xp % XP_PER_LEVEL;
  const levelProgressPct = Math.round((currentLevelXp / XP_PER_LEVEL) * 100);
  const nextLevelXp = level * XP_PER_LEVEL;

  // Grade & persona
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  let grade: RecapGrade;
  let persona: string;
  let headline: string;

  if (txCount === 0 && savingsAddedCents === 0) {
    grade = "New";
    persona = "Fresh Canvas";
    headline = "Log your first expense or savings boost to unlock your monthly recap.";
  } else if (unlockedCount >= 5 || xp >= 700) {
    grade = "S";
    persona = "The Tally Legend";
    headline = "Unstoppable money awareness — budgets, streaks, and savings all firing.";
  } else if (unlockedCount >= 3 || xp >= 420) {
    grade = "A";
    persona = savingsAddedCents > 0 ? "The Steady Saver" : "The Budget Sniper";
    headline = "Strong month! You stayed consistent and kept your spending in sight.";
  } else if (unlockedCount >= 2 || xp >= 200) {
    grade = "B";
    persona = "The Mindful Tracker";
    headline = "Good momentum — a few more streaks or a savings boost will push you to A.";
  } else {
    grade = "C";
    persona = "The Warming-Up Spender";
    headline = "You're on the board! Set a category budget or keep logging to level up.";
  }

  return {
    month,
    monthLabel,
    totalCents,
    prevMonthTotalCents,
    deltaPct,
    txCount,
    daysInMonth,
    elapsedDays,
    activeDays,
    noSpendDays,
    longestStreak,
    avgPerDayCents,
    savingsAddedCents,
    budgetsTracked,
    budgetsUnder,
    topCategory,
    biggestPurchase,
    xp,
    level,
    levelTitle,
    levelProgressPct,
    nextLevelXp,
    grade,
    persona,
    headline,
    badges,
  };
}
