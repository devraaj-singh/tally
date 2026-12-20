"use client";

import { useActionState, useEffect, useState } from "react";
import { addTransaction, type AddState } from "@/app/actions";
import AmountInput from "./AmountInput";
import CategoryTagInput from "./CategoryTagInput";
import { enqueueOfflineTransaction } from "./OfflineQueueSync";

export default function AddTransactionForm({
  categories,
  symbol = "$",
  initialAmount = "",
  initialCategory = "",
  embedded = false,
  onSuccess,
}: {
  categories: string[];
  symbol?: string;
  initialAmount?: string;
  initialCategory?: string;
  embedded?: boolean;
  onSuccess?: () => void;
}) {
  // All fields are controlled so React 19's post-action form reset can't wipe
  // the user's input when validation fails.
  const [amount, setAmount] = useState(initialAmount);
  const [category, setCategory] = useState(initialCategory);
  const [note, setNote] = useState("");
  const [offlineNote, setOfflineNote] = useState("");
  // "" on first render (no hydration mismatch); set to the client's local day after mount.
  const [date, setDate] = useState("");

  const [state, formAction, pending] = useActionState<AddState, FormData>(
    async (prev, formData) => {
      const result = await addTransaction(prev, formData);
      if (result?.ok) {
        setAmount("");
        setCategory("");
        setNote("");
        setOfflineNote("");
        onSuccess?.();
      }
      return result;
    },
    null,
  );

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setDate(new Date().toLocaleDateString("en-CA"));
    });
    return () => cancelAnimationFrame(id);
  }, []);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      e.preventDefault();
      if (!amount.trim() || !category.trim()) {
        setOfflineNote("Enter an amount and category to queue offline.");
        return;
      }
      enqueueOfflineTransaction({
        amount,
        category,
        note,
        date: date || new Date().toLocaleDateString("en-CA"),
      });
      setAmount("");
      setCategory("");
      setNote("");
      setOfflineNote("Saved offline — will sync automatically when you reconnect.");
    } else {
      setOfflineNote("");
    }
  }

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      className={
        embedded
          ? "space-y-4"
          : "space-y-4 rounded-3xl bg-white p-5 shadow-[var(--card-shadow)] ring-1 ring-slate-200/80"
      }
    >
      <AmountInput
        value={amount}
        onChange={setAmount}
        disabled={pending}
        symbol={symbol}
        autoFocus={embedded}
      />
      <CategoryTagInput categories={categories} value={category} onChange={setCategory} />
      <div className="grid grid-cols-[1fr_auto] gap-2.5">
        <input
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Note (optional)"
          aria-label="Note"
          autoComplete="off"
          className="w-full rounded-2xl bg-slate-50 px-4 py-3 text-base ring-1 ring-slate-200/90 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500"
        />
        <input
          name="date"
          type="date"
          value={date}
          aria-label="Date"
          onChange={(e) => setDate(e.target.value)}
          className="rounded-2xl bg-slate-50 px-3 py-3 text-base ring-1 ring-slate-200/90 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500"
        />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      )}
      {offlineNote && (
        <p role="status" className="rounded-xl bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
          {offlineNote}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-2xl bg-accent-600 py-3.5 text-base font-semibold text-white shadow-md shadow-accent-600/20 transition hover:bg-accent-700 active:scale-[0.99] active:bg-accent-700 disabled:opacity-60"
      >
        {pending ? "Adding..." : "Add transaction"}
      </button>
    </form>
  );
}
