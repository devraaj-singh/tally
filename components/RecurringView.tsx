"use client";

import { useActionState, useState, useTransition } from "react";
import { CalendarClock, CheckCircle2, Plus, Trash2 } from "lucide-react";
import {
  addRecurringAction,
  logRecurringAction,
  removeRecurringAction,
  type RecurringState,
} from "@/app/(app)/recurring/actions";
import { currencySymbol, formatCents } from "@/lib/money";

export type RecurringRow = {
  id: string;
  amountCents: number;
  categoryName: string;
  note: string | null;
  dayOfMonth: number;
  lastLoggedMonth: string | null;
};

const input =
  "w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500";

export default function RecurringView({
  items,
  categories,
  currentMonth,
  currency,
}: {
  items: RecurringRow[];
  categories: string[];
  currentMonth: string;
  currency: string;
}) {
  const [state, formAction, addPending] = useActionState<RecurringState, FormData>(
    addRecurringAction,
    null,
  );
  const [status, setStatus] = useState("");
  const [pending, startTransition] = useTransition();
  const sym = currencySymbol(currency);

  function handleLog(id: string) {
    setStatus("");
    startTransition(async () => {
      const res = await logRecurringAction(id, currentMonth);
      if (res.error) setStatus(res.error);
      else setStatus("Logged to your transactions for this month.");
    });
  }

  function handleDelete(id: string) {
    setStatus("");
    startTransition(async () => {
      const res = await removeRecurringAction(id);
      if (res.error) setStatus(res.error);
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
        <h2 className="font-display text-base font-semibold text-slate-900">Add recurring bill</h2>
        <form action={formAction} className="mt-3 space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <input
              name="amount"
              inputMode="decimal"
              required
              placeholder={`Amount (${sym}0.00)`}
              aria-label="Amount"
              className={input}
            />
            <input
              name="dayOfMonth"
              type="number"
              min={1}
              max={28}
              defaultValue={1}
              required
              aria-label="Day of month"
              placeholder="Day (1-28)"
              className={input}
            />
          </div>
          <input
            name="category"
            list="recurring-categories"
            required
            placeholder="Category (e.g. Bills)"
            aria-label="Category"
            className={input}
          />
          <datalist id="recurring-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <input
            name="note"
            maxLength={100}
            placeholder="Bill name (e.g. Internet, Rent)"
            aria-label="Bill name"
            className={input}
          />
          {state?.error && (
            <p role="alert" className="text-sm text-red-600">
              {state.error}
            </p>
          )}
          {state?.ok && (
            <p role="status" className="text-sm text-accent-700">
              {state.ok}
            </p>
          )}
          <button
            type="submit"
            disabled={addPending}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent-600 py-2.5 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60"
          >
            <Plus size={16} /> {addPending ? "Saving..." : "Add recurring bill"}
          </button>
        </form>
      </section>

      {status && (
        <p role="status" className="rounded-xl bg-accent-50 px-3.5 py-2 text-sm text-accent-700">
          {status}
        </p>
      )}

      <section aria-labelledby="recurring-list-heading">
        <h2 id="recurring-list-heading" className="mb-3 font-display text-base font-semibold text-slate-900">
          Monthly bills ({items.length})
        </h2>
        {items.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-slate-100">
            <CalendarClock className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
            <p className="mt-2 font-display text-base font-semibold text-slate-900">No recurring bills</p>
            <p className="mt-1 text-sm text-slate-500">
              Add rent, internet, or subscriptions to log them in one tap each month.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const logged = item.lastLoggedMonth === currentMonth;
              return (
                <li
                  key={item.id}
                  className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {item.note || item.categoryName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.categoryName} · Day {item.dayOfMonth} of every month
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-display font-semibold text-slate-900">
                        {sym}
                        {formatCents(item.amountCents)}
                      </span>
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete ${item.note || item.categoryName}`}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3">
                    {logged ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-accent-700">
                        <CheckCircle2 size={13} /> Logged for {currentMonth}
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => handleLog(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-accent-50 hover:text-accent-700"
                      >
                        <Plus size={13} /> Log for {currentMonth}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
