"use client";

import { motion, useReducedMotion } from "framer-motion";

export type TransactionRowData = {
  id: string;
  amount: string; // pre-formatted, e.g. "12.34"
  amountCents?: number;
  category: string;
  categoryEmoji?: string | null;
  categoryColor?: string | null;
  note: string | null;
  date: string;
};

export default function TransactionRow({
  tx,
  symbol = "$",
  grouped = false,
  onEdit,
}: {
  tx: TransactionRowData;
  symbol?: string;
  grouped?: boolean;
  onEdit?: (tx: TransactionRowData) => void;
}) {
  const reducedMotion = useReducedMotion();
  const accentColor = tx.categoryColor || "#059669";

  return (
    <motion.li
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 24, transition: { duration: 0.16 } }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={
        grouped
          ? "transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
          : "rounded-2xl bg-white shadow-[var(--card-shadow)] ring-1 ring-slate-200/75 transition hover:ring-slate-300"
      }
    >
      <button
        type="button"
        onClick={onEdit ? () => onEdit(tx) : undefined}
        className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-500"
      >
        {/* Circular pastel category icon badge */}
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg"
          style={{ backgroundColor: `${accentColor}1f` }}
        >
          {tx.categoryEmoji || "🏷️"}
        </span>

        {/* Category title + subtitle/note */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{tx.category}</p>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {tx.note ? tx.note : "Tap to edit or add note"}
          </p>
        </div>

        {/* Right-aligned expense amount + subtle date */}
        <div className="shrink-0 text-right">
          <p className="font-display text-sm font-semibold tabular-nums text-rose-500 dark:text-rose-400">
            -{symbol}
            {tx.amount}
          </p>
          <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">{tx.date}</p>
        </div>
      </button>
    </motion.li>
  );
}
