"use client";

import { useTransition } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { removeTransaction } from "@/app/actions";

export type TransactionRowData = {
  id: string;
  amount: string; // pre-formatted, e.g. "12.34"
  category: string;
  note: string | null;
  date: string;
};

export default function TransactionRow({
  tx,
  onEdit,
}: {
  tx: TransactionRowData;
  onEdit?: (tx: TransactionRowData) => void;
}) {
  const [pending, startTransition] = useTransition();
  const reducedMotion = useReducedMotion();

  return (
    <motion.li
      layout={!reducedMotion}
      initial={reducedMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: pending ? 0.5 : 1, y: 0 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 36, transition: { duration: 0.18 } }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/70 transition hover:ring-slate-300"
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
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              {tx.category}
            </span>
            <span className="text-xs tabular-nums text-slate-400">{tx.date}</span>
          </div>
          {tx.note && <p className="mt-1 truncate text-sm text-slate-600">{tx.note}</p>}
        </div>
        <span className="font-display text-lg font-semibold tabular-nums text-slate-900">
          ${tx.amount}
        </span>
      </div>
      <button
        type="button"
        aria-label="Delete transaction"
        disabled={pending}
        onClick={() => startTransition(() => removeTransaction(tx.id))}
        className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600 active:scale-95 dark:hover:bg-red-950/50"
      >
        <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </motion.li>
  );
}
