"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, X } from "lucide-react";
import AddTransactionForm from "./AddTransactionForm";

const PRESETS = ["5", "10", "20", "50"];

export default function QuickAddSheet({
  categories,
  symbol = "$",
}: {
  categories: string[];
  symbol?: string;
}) {
  const [open, setOpen] = useState(false);
  const [presetAmount, setPresetAmount] = useState("");
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function openWithAmount(amount: string) {
    setPresetAmount(amount);
    setOpen(true);
  }

  return (
    <>
      <section className="rounded-3xl bg-white p-3.5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <button
          type="button"
          onClick={() => openWithAmount("")}
          className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl bg-accent-600 px-4 py-3 text-left text-white shadow-md shadow-accent-600/20 transition hover:bg-accent-700 active:scale-[0.99]"
        >
          <span className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
              <Plus className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold">Log an expense</span>
          </span>
          <span className="text-xs font-medium text-emerald-100">Tap to add</span>
        </button>

        <div className="mt-2.5 flex items-center gap-1.5" role="group" aria-label="Quick amount presets">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Quick
          </span>
          {PRESETS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => openWithAmount(amt)}
              className="flex-1 min-h-[36px] rounded-xl bg-slate-50 px-2 py-1.5 font-display text-xs font-semibold tabular-nums text-slate-700 ring-1 ring-slate-200/80 transition hover:border-accent-500 hover:bg-accent-50/70 hover:text-accent-700 active:scale-95"
            >
              {symbol}
              {amt}
            </button>
          ))}
        </div>
      </section>

      <AnimatePresence>
        {open && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Log an expense"
          >
            <motion.button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
            />
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { y: "100%" }}
              animate={reducedMotion ? { opacity: 1 } : { y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 340 }}
              className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Log an expense
                </h2>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <AddTransactionForm
                key={presetAmount || "blank"}
                categories={categories}
                symbol={symbol}
                initialAmount={presetAmount}
                embedded
                onSuccess={() => setOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
