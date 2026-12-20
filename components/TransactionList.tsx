"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDownWideNarrow, Clock, PackageOpen, Search, X } from "lucide-react";
import { formatCents } from "@/lib/money";
import EditTransactionSheet from "./EditTransactionSheet";
import TransactionRow, { type TransactionRowData } from "./TransactionRow";

function parseDayParts(dateStr: string, today?: string): {
  dayNum: string;
  weekday: string;
  monthYear: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    return { dayNum: "--", weekday: dateStr, monthYear: "" };
  }
  const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const dayNum = String(d.getUTCDate()).padStart(2, "0");
  const monthYear = d.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  if (today && dateStr === today) {
    return { dayNum, weekday: "Today", monthYear };
  }
  if (today) {
    const t = new Date(`${today}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() - 1);
    if (dateStr === t.toISOString().slice(0, 10)) {
      return { dayNum, weekday: "Yesterday", monthYear };
    }
  }
  const weekday = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return { dayNum, weekday, monthYear };
}

function centsOf(tx: TransactionRowData): number {
  if (typeof tx.amountCents === "number") return tx.amountCents;
  const n = Math.round(Number(tx.amount.replace(/,/g, "")) * 100);
  return Number.isFinite(n) ? n : 0;
}

export default function TransactionList({
  items,
  categories,
  symbol = "$",
  today,
  groupByDay = false,
  searchable = false,
  empty,
}: {
  items: TransactionRowData[];
  categories: string[];
  symbol?: string;
  today?: string;
  groupByDay?: boolean;
  searchable?: boolean;
  empty?: { title: string; hint: string };
}) {
  const [editing, setEditing] = useState<TransactionRowData | null>(null);
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "largest">("newest");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter(
          (tx) =>
            tx.category.toLowerCase().includes(q) ||
            (tx.note && tx.note.toLowerCase().includes(q)) ||
            tx.amount.includes(q),
        )
      : items;
    if (sortBy === "largest") {
      return [...list].sort((a, b) => centsOf(b) - centsOf(a));
    }
    return list;
  }, [items, query, sortBy]);

  const dayGroups = useMemo(() => {
    if (!groupByDay || sortBy === "largest") return null;
    const map = new Map<string, { date: string; totalCents: number; txs: TransactionRowData[] }>();
    for (const tx of filtered) {
      const existing = map.get(tx.date);
      if (existing) {
        existing.txs.push(tx);
        existing.totalCents += centsOf(tx);
      } else {
        map.set(tx.date, { date: tx.date, totalCents: centsOf(tx), txs: [tx] });
      }
    }
    return Array.from(map.values());
  }, [filtered, groupByDay, sortBy]);

  return (
    <div>
      <EditTransactionSheet
        tx={editing}
        categories={categories}
        symbol={symbol}
        onClose={() => setEditing(null)}
      />

      {searchable && items.length > 0 && (
        <div className="mb-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search transactions..."
              aria-label="Search transactions"
              className="w-full rounded-2xl bg-white py-2.5 pl-10 pr-9 text-base text-slate-900 shadow-xs ring-1 ring-slate-200/80 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSortBy((s) => (s === "newest" ? "largest" : "newest"))}
            aria-label={sortBy === "newest" ? "Sort by largest amount" : "Sort by newest"}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200/80 transition hover:ring-slate-300 active:scale-95"
          >
            {sortBy === "newest" ? (
              <>
                <Clock className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                Newest
              </>
            ) : (
              <>
                <ArrowDownWideNarrow className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                Largest
              </>
            )}
          </button>
        </div>
      )}

      {dayGroups ? (
        <div className="space-y-4">
          {dayGroups.map((group) => {
            const { dayNum, weekday, monthYear } = parseDayParts(group.date, today);
            return (
              <section
                key={group.date}
                aria-label={`${weekday} ${monthYear}`}
                className="overflow-hidden rounded-3xl bg-white shadow-[var(--card-shadow)] ring-1 ring-slate-200/80"
              >
                {/* Day card header matching modern mobile banking layout */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <span className="font-display text-3xl font-semibold leading-none tabular-nums tracking-tight text-slate-900">
                      {dayNum}
                    </span>
                    <div>
                      <p className="text-sm font-semibold leading-tight text-slate-900">
                        {weekday}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">{monthYear}</p>
                    </div>
                  </div>
                  <span className="font-display text-base font-semibold tabular-nums text-slate-900">
                    {symbol}
                    {formatCents(group.totalCents)}
                  </span>
                </div>

                {/* Transactions inside the day card */}
                <ul className="divide-y divide-slate-100">
                  <AnimatePresence initial={false}>
                    {group.txs.map((tx) => (
                      <TransactionRow
                        key={tx.id}
                        tx={tx}
                        symbol={symbol}
                        grouped
                        onEdit={setEditing}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <ul className="space-y-2.5">
          <AnimatePresence initial={false}>
            {filtered.map((tx) => (
              <TransactionRow key={tx.id} tx={tx} symbol={symbol} onEdit={setEditing} />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <AnimatePresence>
        {filtered.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { delay: 0.12 } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="flex flex-col items-center justify-center rounded-3xl bg-white/70 px-6 py-14 text-center ring-1 ring-slate-200/60"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <PackageOpen className="h-7 w-7" aria-hidden="true" />
            </span>
            <p className="mt-4 font-display text-base font-semibold text-slate-800">
              {query ? "No matching transactions" : (empty?.title ?? "No transactions yet")}
            </p>
            <p className="mt-1 text-sm text-slate-400">
              {query
                ? `Nothing matched "${query}".`
                : (empty?.hint ?? "Tap + Log an expense to add one")}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
