"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus, X } from "lucide-react";
import AddTransactionForm from "./AddTransactionForm";

export type QuickCategory = {
  name: string;
  emoji: string | null;
  color: string | null;
};

const STARTER_SHORTCUTS: QuickCategory[] = [
  { name: "Food", emoji: "🍜", color: "#10b981" },
  { name: "Coffee", emoji: "☕", color: "#f59e0b" },
  { name: "Transit", emoji: "🚇", color: "#3b82f6" },
  { name: "Groceries", emoji: "🛒", color: "#22c55e" },
];

export default function QuickAddSheet({
  categories,
  symbol = "$",
}: {
  categories: QuickCategory[];
  symbol?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("");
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

  function openSheet(categoryName = "") {
    setSelectedCategory(categoryName);
    setOpen(true);
  }

  const userShortcuts = categories
    .filter((c) => c.name.toLowerCase() !== "uncategorized")
    .slice(0, 4);
  const shortcuts = userShortcuts.length > 0 ? userShortcuts : STARTER_SHORTCUTS;
  const categoryNames = categories.map((c) => c.name);

  return (
    <>
      <section className="rounded-3xl bg-white p-5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80">
        <button
          type="button"
          onClick={() => openSheet("")}
          className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-accent-600 px-5 py-3.5 text-base font-semibold text-white shadow-md shadow-accent-600/25 transition hover:bg-accent-700 active:scale-[0.99]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20">
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span>Log an expense</span>
        </button>

        <p className="mt-2.5 text-center text-xs text-slate-500">
          Tap above or pick a category below — type the amount and hit save.
        </p>

        <div
          className="mt-4 flex flex-wrap justify-center gap-2"
          role="group"
          aria-label="One-tap category shortcuts"
        >
          {shortcuts.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => openSheet(cat.name)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/85 transition hover:bg-accent-50/70 hover:text-accent-700 hover:ring-accent-300 active:scale-95"
            >
              <span aria-hidden="true">{cat.emoji || "🏷️"}</span>
              <span>{cat.name}</span>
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
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {selectedCategory ? `Log ${selectedCategory}` : "Log an expense"}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedCategory
                      ? "Just enter how much you spent and tap Add transaction."
                      : "Enter how much you spent, pick a category, and save."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <AddTransactionForm
                key={selectedCategory || "blank"}
                categories={categoryNames}
                symbol={symbol}
                initialCategory={selectedCategory}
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
