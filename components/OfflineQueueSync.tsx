"use client";

import { useEffect, useState } from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { addTransaction } from "@/app/actions";

export const OFFLINE_QUEUE_KEY = "tally_offline_tx_queue";

export type QueuedTransaction = {
  id: string;
  amount: string;
  category: string;
  note: string;
  date: string;
};

export function readOfflineQueue(): QueuedTransaction[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineTransaction(tx: Omit<QueuedTransaction, "id">): QueuedTransaction[] {
  const next = [...readOfflineQueue(), { ...tx, id: crypto.randomUUID() }];
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("tally-offline-queue-updated"));
  return next;
}

export default function OfflineQueueSync() {
  const [count, setCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  async function flushQueue() {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const queued = readOfflineQueue();
    if (queued.length === 0) return;

    setSyncing(true);
    const remaining: QueuedTransaction[] = [];
    for (const item of queued) {
      try {
        const fd = new FormData();
        fd.set("amount", item.amount);
        fd.set("category", item.category);
        fd.set("note", item.note);
        fd.set("date", item.date);
        const res = await addTransaction(null, fd);
        if (res?.error) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
    setCount(remaining.length);
    setSyncing(false);
  }

  useEffect(() => {
    const refresh = () => setCount(readOfflineQueue().length);
    const onOnline = () => void flushQueue();
    queueMicrotask(() => {
      refresh();
      if (navigator.onLine && readOfflineQueue().length > 0) {
        void flushQueue();
      }
    });
    window.addEventListener("online", onOnline);
    window.addEventListener("tally-offline-queue-updated", refresh);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("tally-offline-queue-updated", refresh);
    };
  }, []);

  if (count === 0) return null;

  return (
    <div className="mx-auto max-w-md px-5 pt-2">
      <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 ring-1 ring-amber-200">
        <span className="flex items-center gap-1.5">
          <WifiOff size={14} aria-hidden="true" />
          {count} offline {count === 1 ? "transaction" : "transactions"} pending sync
        </span>
        <button
          type="button"
          disabled={syncing}
          onClick={() => void flushQueue()}
          className="inline-flex items-center gap-1 font-semibold text-amber-950 underline"
        >
          <RefreshCw size={12} className={syncing ? "animate-spin" : ""} />
          {syncing ? "Syncing..." : "Sync now"}
        </button>
      </div>
    </div>
  );
}
