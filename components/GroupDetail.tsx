"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Copy,
  ExternalLink,
  Plus,
  ReceiptText,
  RefreshCw,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  addMemberAction,
  deleteGroupAction,
  deleteSharedReceiptAction,
  logReceiptShareAction,
  regenerateJoinCodeAction,
  removeMemberAction,
  toggleReceiptSettledAction,
  type GroupActionState,
} from "@/app/(app)/groups/actions";
import { buildPaymentLink, simplifyDebts } from "@/lib/debt";
import { formatCents } from "@/lib/money";

export type GroupDetailProps = {
  currentUserId: string;
  group: {
    id: string;
    name: string;
    description: string | null;
    joinCode: string;
    createdBy: string;
    members: {
      userId: string;
      username: string;
      displayName: string | null;
      avatarEmoji: string | null;
      paymentHandle: string | null;
      role: string;
    }[];
  };
  receipts: {
    id: string;
    paidBy: string;
    paidByName: string;
    title: string;
    taxCents: number;
    tipCents: number;
    feeCents: number;
    discountCents: number;
    totalCents: number;
    receiptDate: string;
    imageDataUrl: string | null;
    items: {
      id: string;
      name: string;
      amountCents: number;
      assigneeIds: string[];
    }[];
    shares: {
      userId: string;
      username: string;
      displayName: string | null;
      avatarEmoji: string | null;
      paymentHandle: string | null;
      subtotalCents: number;
      taxCents: number;
      totalCents: number;
      settledAt: string | null;
    }[];
  }[];
};

const card = "rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200";
const input =
  "min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent-500";

export default function GroupDetail({ currentUserId, group, receipts }: GroupDetailProps) {
  const [addState, addAction, addPending] = useActionState<GroupActionState, FormData>(
    addMemberAction,
    null,
  );
  const [status, setStatus] = useState("");
  const [joinCode, setJoinCode] = useState(group.joinCode);
  const [loggedIds, setLoggedIds] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  async function copyJoinCode() {
    try {
      await navigator.clipboard.writeText(joinCode);
      setStatus(`Copied group code ${joinCode}.`);
    } catch {
      setStatus(`Group code: ${joinCode}`);
    }
  }

  function handleRegenerateCode() {
    setStatus("");
    startTransition(async () => {
      const res = await regenerateJoinCodeAction(group.id);
      if (res.error) setStatus(res.error);
      else if (res.joinCode) {
        setJoinCode(res.joinCode);
        setStatus(`New 5-digit group code: ${res.joinCode}`);
      }
    });
  }

  const isOwner = group.createdBy === currentUserId;
  const memberById = new Map(group.members.map((m) => [m.userId, m]));
  const memberLabel = new Map(
    group.members.map((m) => [m.userId, m.displayName || m.username]),
  );

  // Compute simplified settle-up transfers across all unsettled shares in this group.
  const unsettledObligations = receipts.flatMap((r) =>
    r.shares
      .filter((s) => !s.settledAt && s.userId !== r.paidBy)
      .map((s) => ({
        fromUserId: s.userId,
        toUserId: r.paidBy,
        amountCents: s.totalCents,
      })),
  );
  const transfers = simplifyDebts(unsettledObligations);

  function handleToggleSettled(receiptId: string, targetUserId: string) {
    setStatus("");
    startTransition(async () => {
      const res = await toggleReceiptSettledAction(group.id, receiptId, targetUserId);
      if (res.error) setStatus(res.error);
    });
  }

  function handleDeleteReceipt(receiptId: string) {
    setStatus("");
    startTransition(async () => {
      const res = await deleteSharedReceiptAction(group.id, receiptId);
      if (res.error) setStatus(res.error);
    });
  }

  function handleRemoveMember(targetUserId: string) {
    setStatus("");
    startTransition(async () => {
      const res = await removeMemberAction(group.id, targetUserId);
      if (res.error) setStatus(res.error);
    });
  }

  function handleDeleteGroup() {
    setStatus("");
    startTransition(async () => {
      const res = await deleteGroupAction(group.id);
      if (res?.error) setStatus(res.error);
    });
  }

  function handleLogMyShare(receiptId: string, amountCents: number, title: string, date: string) {
    setStatus("");
    startTransition(async () => {
      const res = await logReceiptShareAction({
        amountCents,
        title: `${title} (${group.name})`,
        date,
      });
      if (res.error) setStatus(res.error);
      else {
        setLoggedIds((prev) => [...prev, receiptId]);
        setStatus(`Logged $${formatCents(amountCents)} to your transactions.`);
      }
    });
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-gradient-to-b from-accent-50/60 to-white px-5 pb-24 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold text-slate-900">{group.name}</h1>
          {group.description && <p className="mt-1 text-sm text-slate-500">{group.description}</p>}
        </div>
        <Link
          href={`/receipt?groupId=${group.id}`}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-accent-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700"
        >
          <ReceiptText size={16} />
          Split receipt
        </Link>
      </div>

      {status && (
        <p role="status" className="mt-4 rounded-xl bg-amber-50 px-3.5 py-2 text-sm text-amber-900">
          {status}
        </p>
      )}

      {/* 5-Digit Join Code */}
      {joinCode && (
        <section className={`${card} mt-5 flex items-center justify-between gap-3`} aria-label="Group join code">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              5-digit join code
            </p>
            <p className="mt-0.5 font-mono text-2xl font-bold tracking-[0.25em] text-slate-900">
              {joinCode}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void copyJoinCode()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent-50 px-3 py-2 text-xs font-semibold text-accent-700 hover:bg-accent-100"
            >
              <Copy size={14} /> Copy
            </button>
            {isOwner && (
              <button
                type="button"
                disabled={pending}
                onClick={handleRegenerateCode}
                title="Generate new 5-digit code"
                aria-label="Generate new 5-digit code"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
              >
                <RefreshCw size={14} />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Members */}
      <section className={`${card} mt-5`} aria-labelledby="members-heading">
        <h2 id="members-heading" className="font-display text-base font-semibold text-slate-900">
          Members ({group.members.length})
        </h2>
        <ul className="mt-2.5 divide-y divide-slate-100">
          {group.members.map((m) => (
            <li key={m.userId} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="text-lg" aria-hidden="true">
                  {m.avatarEmoji || "🙂"}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">
                    {m.displayName || m.username}
                    {m.userId === currentUserId ? " (You)" : ""}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    @{m.username}
                    {m.paymentHandle ? ` · ${m.paymentHandle}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {m.role === "owner" && (
                  <span className="rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700">
                    Owner
                  </span>
                )}
                {m.userId !== group.createdBy && (isOwner || m.userId === currentUserId) && (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => handleRemoveMember(m.userId)}
                    aria-label={
                      m.userId === currentUserId
                        ? "Leave group"
                        : `Remove ${m.displayName || m.username}`
                    }
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>

        <form action={addAction} className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
          <input type="hidden" name="groupId" value={group.id} />
          <input
            name="username"
            required
            autoCapitalize="none"
            placeholder="Add by email or username"
            aria-label="Member email or username"
            className={input}
          />
          <button
            type="submit"
            disabled={addPending}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            <UserPlus size={15} /> Add
          </button>
        </form>
        {addState?.error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {addState.error}
          </p>
        )}
        {addState?.ok && (
          <p role="status" className="mt-2 text-sm text-accent-700">
            {addState.ok}
          </p>
        )}
      </section>

      {/* Settle Up (Smart Debt Simplification) */}
      <section className={`${card} mt-5`} aria-labelledby="settle-heading">
        <h2 id="settle-heading" className="font-display text-base font-semibold text-slate-900">
          Settle up
        </h2>
        {transfers.length === 0 ? (
          <p className="mt-1.5 text-sm text-accent-700">All settled up in this group.</p>
        ) : (
          <ul className="mt-2.5 divide-y divide-slate-100">
            {transfers.map((t) => {
              const fromName = memberLabel.get(t.fromUserId) ?? "Member";
              const toMember = memberById.get(t.toUserId);
              const toName = toMember?.displayName || toMember?.username || "Member";
              const amountStr = formatCents(t.amountCents);
              const payLink =
                t.fromUserId === currentUserId
                  ? buildPaymentLink(toMember?.paymentHandle, amountStr, `${group.name} settle up`)
                  : null;
              return (
                <li
                  key={`${t.fromUserId}-${t.toUserId}`}
                  className="flex flex-col gap-1.5 py-2.5 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-medium text-slate-800">
                      {fromName}
                      <ArrowRight size={14} className="text-slate-400" aria-hidden="true" />
                      {toName}
                    </span>
                    <span className="font-display font-semibold text-accent-700">${amountStr}</span>
                  </div>
                  {payLink && (
                    <a
                      href={payLink.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-fit items-center gap-1 rounded-lg bg-accent-50 px-2.5 py-1 text-xs font-semibold text-accent-700 hover:bg-accent-100"
                    >
                      {payLink.label} <ExternalLink size={12} />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Shared Receipts */}
      <section className="mt-6" aria-labelledby="receipts-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="receipts-heading" className="font-display text-base font-semibold text-slate-900">
            Shared receipts ({receipts.length})
          </h2>
        </div>

        {receipts.length === 0 ? (
          <div className="rounded-2xl bg-white p-7 text-center ring-1 ring-slate-100">
            <ReceiptText className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-2 font-display text-base font-semibold text-slate-900">
              No shared receipts yet
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Scan or enter a receipt and share it with {group.name}.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {receipts.map((r) => {
              const myShare = r.shares.find((s) => s.userId === currentUserId);
              const canDelete = r.paidBy === currentUserId || isOwner;
              const logged = loggedIds.includes(r.id);

              return (
                <article key={r.id} className={card}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-base font-semibold text-slate-900">
                        {r.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {r.receiptDate} · Paid by {r.paidByName}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-display text-base font-semibold text-slate-900">
                        ${formatCents(r.totalCents)}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() => handleDeleteReceipt(r.id)}
                          aria-label={`Delete receipt ${r.title}`}
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Items breakdown */}
                  <details className="mt-3 text-xs text-slate-600">
                    <summary className="cursor-pointer font-medium text-slate-700">
                      {r.items.length} {r.items.length === 1 ? "item" : "items"} · Tax $
                      {formatCents(r.taxCents)}
                      {r.tipCents > 0 ? ` · Tip $${formatCents(r.tipCents)}` : ""}
                      {r.feeCents > 0 ? ` · Fee $${formatCents(r.feeCents)}` : ""}
                      {r.discountCents > 0 ? ` · Disc −$${formatCents(r.discountCents)}` : ""}
                    </summary>
                    <ul className="mt-2 space-y-1.5 border-t border-slate-100 pt-2">
                      {r.items.map((item) => (
                        <li key={item.id} className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-medium text-slate-800">{item.name}</span>
                            <span className="ml-1.5 text-slate-400">
                              ({item.assigneeIds.map((id) => memberLabel.get(id) ?? "Member").join(", ")})
                            </span>
                          </div>
                          <span className="shrink-0 font-medium">${formatCents(item.amountCents)}</span>
                        </li>
                      ))}
                    </ul>
                    {r.imageDataUrl && (
                      <div className="mt-3 border-t border-slate-100 pt-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={r.imageDataUrl}
                          alt={`Receipt photo for ${r.title}`}
                          className="max-h-64 w-full rounded-xl bg-slate-50 object-contain ring-1 ring-slate-200"
                        />
                      </div>
                    )}
                  </details>

                  {/* Shares */}
                  <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-1">
                    {r.shares.map((s) => {
                      const canToggle =
                        s.userId !== r.paidBy &&
                        (currentUserId === r.paidBy || currentUserId === s.userId);
                      const isSettled = Boolean(s.settledAt);
                      return (
                        <li
                          key={s.userId}
                          className="flex items-center justify-between gap-2 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {s.avatarEmoji ? `${s.avatarEmoji} ` : ""}
                              {s.displayName || s.username}
                              {s.userId === r.paidBy ? (
                                <span className="ml-1.5 text-xs font-normal text-slate-400">
                                  (paid)
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500">
                              Items ${formatCents(s.subtotalCents)} + tax ${formatCents(s.taxCents)}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-display font-semibold text-slate-900">
                              ${formatCents(s.totalCents)}
                            </span>
                            {canToggle ? (
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => handleToggleSettled(r.id, s.userId)}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                                  isSettled
                                    ? "bg-accent-50 text-accent-700"
                                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                }`}
                              >
                                {isSettled ? <CheckCircle2 size={13} /> : <Circle size={13} />}
                                {isSettled ? "Paid" : "Unpaid"}
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-accent-50 px-2.5 py-1 text-xs font-medium text-accent-700">
                                <CheckCircle2 size={13} />
                                {isSettled ? "Paid" : "Unpaid"}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {myShare && (
                    <div className="mt-3 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        disabled={pending || logged}
                        onClick={() =>
                          handleLogMyShare(r.id, myShare.totalCents, r.title, r.receiptDate)
                        }
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                      >
                        <Plus size={14} />
                        {logged
                          ? "Logged to your transactions"
                          : `Log my share ($${formatCents(myShare.totalCents)}) to Tally`}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {isOwner && (
        <div className="mt-8 border-t border-slate-200 pt-5">
          <button
            type="button"
            disabled={pending}
            onClick={handleDeleteGroup}
            className="w-full rounded-xl border border-red-200 bg-white py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
          >
            Delete group
          </button>
        </div>
      )}
    </main>
  );
}
