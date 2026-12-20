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

export type TopCategoryItem = {
  name: string;
  emoji: string | null;
  color: string | null;
  totalCents: number;
  sharePct: number;
};

export type MonthlyRecapData = {
  month: string;
  monthLabel: string;
  shortMonth: string;
  totalCents: number;
  prevMonthTotalCents: number;
  deltaPct: number | null;
  txCount: number;
  daysInMonth: number;
  elapsedDays: number;
  activeDays: number;
  noSpendDays: number;
  avgPerDayCents: number;
  savingsAddedCents: number;
  budgetsTracked: number;
  budgetsUnder: number;
  topCategory: TopCategoryItem | null;
  topCategories: TopCategoryItem[];
  busiestWeekday: {
    day: string;
    totalCents: number;
    txCount: number;
  } | null;
  biggestPurchase: {
    amountCents: number;
    categoryName: string;
    note: string | null;
    date: string;
  } | null;
  persona: string;
  personaTagline: string;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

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

function weekdayForDate(dateStr: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return null;
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return WEEKDAYS[d.getUTCDay()] ?? null;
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
  const dateObj = new Date(Date.UTC(year, mon - 1, 1));
  const monthLabel = dateObj.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const shortMonth = dateObj.toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });

  const daysInMonth = daysInCalendarMonth(month);
  const elapsedDays = computeElapsedDays(month, today, daysInMonth);
  const txCount = transactions.length;
  const totalCents = transactions.reduce((sum, t) => sum + t.amountCents, 0);

  const uniqueDaySet = new Set(transactions.map((t) => t.date.slice(0, 10)));
  const activeDays = uniqueDaySet.size;
  const noSpendDays = Math.max(0, elapsedDays - activeDays);
  const avgPerDayCents = elapsedDays > 0 ? Math.round(totalCents / elapsedDays) : 0;

  const deltaPct =
    prevMonthTotalCents > 0
      ? Math.round(((totalCents - prevMonthTotalCents) / prevMonthTotalCents) * 100)
      : null;

  const topCategories: TopCategoryItem[] = categoryBreakdown
    .filter((c) => c.totalCents > 0)
    .sort((a, b) => b.totalCents - a.totalCents)
    .slice(0, 5)
    .map((c) => ({
      name: c.name,
      emoji: c.emoji,
      color: c.color,
      totalCents: c.totalCents,
      sharePct: totalCents > 0 ? Math.round((c.totalCents / totalCents) * 100) : 0,
    }));

  const topCategory = topCategories[0] ?? null;

  let biggestPurchase: MonthlyRecapData["biggestPurchase"] = null;
  const weekdayTotals = new Map<string, { totalCents: number; txCount: number }>();

  for (const tx of transactions) {
    if (!biggestPurchase || tx.amountCents > biggestPurchase.amountCents) {
      biggestPurchase = {
        amountCents: tx.amountCents,
        categoryName: tx.categoryName,
        note: tx.note,
        date: tx.date,
      };
    }
    const wd = weekdayForDate(tx.date);
    if (wd) {
      const prev = weekdayTotals.get(wd) ?? { totalCents: 0, txCount: 0 };
      weekdayTotals.set(wd, {
        totalCents: prev.totalCents + tx.amountCents,
        txCount: prev.txCount + 1,
      });
    }
  }

  let busiestWeekday: MonthlyRecapData["busiestWeekday"] = null;
  for (const [day, stats] of weekdayTotals.entries()) {
    if (!busiestWeekday || stats.totalCents > busiestWeekday.totalCents) {
      busiestWeekday = { day, totalCents: stats.totalCents, txCount: stats.txCount };
    }
  }

  const budgeted = categoryBreakdown.filter(
    (c) => c.monthlyBudgetCents !== null && c.monthlyBudgetCents > 0,
  );
  const budgetsTracked = budgeted.length;
  const budgetsUnder = budgeted.filter(
    (c) => c.totalCents <= (c.monthlyBudgetCents ?? 0),
  ).length;

  // Spotify Wrapped-style spending persona
  let persona: string;
  let personaTagline: string;

  if (txCount === 0 && savingsAddedCents === 0) {
    persona = "Blank Canvas";
    personaTagline = `No spending logged in ${shortMonth} yet — your story starts with your first entry.`;
  } else if (savingsAddedCents > 0 && (deltaPct === null || deltaPct <= 0)) {
    persona = "The Future Builder";
    personaTagline = "You grew your savings while keeping spending right where you wanted it.";
  } else if (noSpendDays >= Math.ceil(elapsedDays * 0.6) && txCount > 0) {
    persona = "The Minimalist";
    personaTagline = `You had ${noSpendDays} zero-spend days — intentional, calm, and unbothered.`;
  } else if (busiestWeekday && (busiestWeekday.day === "Saturday" || busiestWeekday.day === "Sunday")) {
    persona = "The Weekend Headliner";
    personaTagline = `${busiestWeekday.day}s stole the spotlight as your biggest spending day.`;
  } else if (topCategory && topCategory.sharePct >= 50) {
    persona = "The Loyal Regular";
    personaTagline = `${topCategory.name} made up ${topCategory.sharePct}% of your month — you know what you love.`;
  } else if (deltaPct !== null && deltaPct <= -15) {
    persona = "The Comeback Story";
    personaTagline = `Down ${Math.abs(deltaPct)}% from last month — serious discipline energy.`;
  } else {
    persona = "The Everyday Explorer";
    personaTagline = `Spread across ${topCategories.length} ${topCategories.length === 1 ? "category" : "categories"} with ${txCount} moments logged.`;
  }

  return {
    month,
    monthLabel,
    shortMonth,
    totalCents,
    prevMonthTotalCents,
    deltaPct,
    txCount,
    daysInMonth,
    elapsedDays,
    activeDays,
    noSpendDays,
    avgPerDayCents,
    savingsAddedCents,
    budgetsTracked,
    budgetsUnder,
    topCategory,
    topCategories,
    busiestWeekday,
    biggestPurchase,
    persona,
    personaTagline,
  };
}
