"use client";

import { useTransition } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { removeTransaction } from "@/app/actions";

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
  const [pending, startTransition] = useTransition();
  const reducedMotion = useReducedMotion();
  const accentColor = tx.categoryColor || "#059669";

  return (
    <motion.li
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: pending ? 0.5 : 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 32, transition: { duration: 0.16 } }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={
        grouped
          ? "flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
          : "flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/70 transition hover:ring-slate-300"
      }
    >
      <div
        role={onEdit ? "button" : undefined}
        tabIndex={onEdit ? 0 : undefined}
        onClick={onEdit ? () => onEdit(tx) : undefined}
        onKeyDown={
          onEdit
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onEdit(tx);
                }
              }
            : undefined
        }
        className={`flex min-w-0 flex-1 items-center gap-3 ${onEdit ? "cursor-pointer" : ""}`}
      >
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-lg"
          style={{ backgroundColor: `${accentColor}1f` }}
        >
          {tx.categoryEmoji || "🏷️"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">
            {tx.note || tx.category}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
            <span className="truncate font-medium">{tx.category}</span>
            {!grouped && (
              <>
                <span aria-hidden="true">&middot;</span>
                <span className="shrink-0 tabular-nums text-slate-400">{tx.date}</span>
              </>
            )}
          </div>
        </div>
        <span className="shrink-0 font-display text-base font-semibold tabular-nums text-slate-900">
          {symbol}
          {tx.amount}
        </span>
      </div>
      <button
        type="button"
        aria-label="Delete transaction"
        disabled={pending}
        onClick={() => startTransition(() => removeTransaction(tx.id))}
        className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:hover:bg-red-950/50"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </motion.li>
  );
}
