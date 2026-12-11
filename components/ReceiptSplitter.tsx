"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Clipboard, Plus, Share2, Trash2, Users } from "lucide-react";
import { useState, useTransition } from "react";
import { shareReceiptAction } from "@/app/(app)/receipt/actions";
import { formatCents, parseAmountToCents } from "@/lib/money";
import { parseReceipt, splitReceipt } from "@/lib/receipt";

type Person = { id: string; name: string };
type Item = { id: string; name: string; amount: string; people: string[] };
export type ReceiptGroupOption = { id: string; name: string; members: Person[] };

const field = "min-w-0 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 focus:outline-none focus:ring-2 focus:ring-accent-500";
const iconButton = "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40";
const newId = () => crypto.randomUUID();

export default function ReceiptSplitter({
  currentUserId,
  groups = [],
  initialGroupId,
  defaultDate = "",
}: {
  currentUserId?: string;
  groups?: ReceiptGroupOption[];
  initialGroupId?: string;
  defaultDate?: string;
}) {
  const router = useRouter();
  const [selectedGroupId, setSelectedGroupId] = useState<string>(initialGroupId ?? "");
  const activeGroup = groups.find((g) => g.id === selectedGroupId) ?? null;

  const [adHocPeople, setAdHocPeople] = useState<Person[]>([{ id: "you", name: "You" }]);
  const [personName, setPersonName] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [tax, setTax] = useState("0.00");
  const [tip, setTip] = useState("0.00");
  const [fee, setFee] = useState("0.00");
  const [discount, setDiscount] = useState("0.00");
  const [extraSplitMode, setExtraSplitMode] = useState<"proportional" | "equal">("proportional");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [receiptDate, setReceiptDate] = useState(defaultDate);
  const [paidBy, setPaidBy] = useState(currentUserId ?? "");
  const [reading, setReading] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [receiptText, setReceiptText] = useState("");
  const [sharing, startShare] = useTransition();

  const people = activeGroup ? activeGroup.members : adHocPeople;

  function parseOptionalCents(raw: string): { cents: number } | { error: string } {
    const t = raw.trim();
    if (t === "" || /^0(?:\.0{1,2})?$/.test(t)) return { cents: 0 };
    return parseAmountToCents(t);
  }

  async function compressReceiptImage(file: File): Promise<string | null> {
    try {
      const bitmap = await createImageBitmap(file);
      const maxDim = 900;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.72);
    } catch {
      return null;
    }
  }

  /** High-contrast grayscale preprocessing on canvas to improve local Tesseract.js receipt OCR. */
  async function preprocessForOcr(file: File): Promise<Blob | File> {
    try {
      const bitmap = await createImageBitmap(file);
      const targetMax = 1800;
      const longest = Math.max(bitmap.width, bitmap.height);
      const scale = longest < 1200 ? Math.min(2, targetMax / longest) : Math.min(1, targetMax / longest);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = img.data;
      // Grayscale + contrast stretch to sharpen faded thermal receipt text
      let min = 255;
      let max = 0;
      for (let i = 0; i < d.length; i += 4) {
        const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
        d[i] = d[i + 1] = d[i + 2] = lum;
        if (lum < min) min = lum;
        if (lum > max) max = lum;
      }
      const range = Math.max(1, max - min);
      for (let i = 0; i < d.length; i += 4) {
        const stretched = Math.min(255, Math.max(0, Math.round(((d[i] - min) * 255) / range)));
        // Slight contrast boost around midpoint
        const boosted = stretched > 175 ? 255 : Math.max(0, Math.round(stretched * 0.9));
        d[i] = d[i + 1] = d[i + 2] = boosted;
      }
      ctx.putImageData(img, 0, 0);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      return blob ?? file;
    } catch {
      return file;
    }
  }

  function handleGroupChange(nextGroupId: string) {
    setSelectedGroupId(nextGroupId);
    const nextGroup = groups.find((g) => g.id === nextGroupId);
    const allowedIds = new Set((nextGroup ? nextGroup.members : adHocPeople).map((p) => p.id));
    setItems((current) =>
      current.map((item) => ({
        ...item,
        people: item.people.filter((id) => allowedIds.has(id)),
      })),
    );
    if (nextGroup) {
      const defaultPayer =
        nextGroup.members.find((m) => m.id === currentUserId)?.id ?? nextGroup.members[0]?.id ?? "";
      setPaidBy(defaultPayer);
    }
    setMessage("");
  }

  function importText(text: string) {
    const parsed = parseReceipt(text);
    if (parsed.items.length === 0) {
      setMessage("No items recognized. Try another image or add items manually.");
      return;
    }
    setItems(parsed.items.map((item) => ({ id: newId(), name: item.name, amount: formatCents(item.cents), people: [] })));
    setTax(formatCents(parsed.taxCents ?? 0));
    if (parsed.tipCents !== undefined && parsed.tipCents !== null) setTip(formatCents(parsed.tipCents));
    if (parsed.feeCents !== undefined && parsed.feeCents !== null) setFee(formatCents(parsed.feeCents));
    if (parsed.discountCents !== undefined && parsed.discountCents !== null) setDiscount(formatCents(parsed.discountCents));
    setMessage("Review the recognized items, tax, and extras before splitting.");
  }

  async function readImage(file: File) {
    setReading(true);
    setOcrProgress(0);
    setMessage("");
    try {
      const [compressed, prepared] = await Promise.all([
        compressReceiptImage(file),
        preprocessForOcr(file),
      ]);
      if (compressed) setImageDataUrl(compressed);

      const { recognize } = await import("tesseract.js");
      const result = await recognize(prepared, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });
      setReceiptText(result.data.text);
      importText(result.data.text);
    } catch {
      setMessage("Could not read the image. Try a clearer photo or enter items manually.");
    } finally {
      setReading(false);
      setOcrProgress(null);
    }
  }

  function addPerson() {
    const name = personName.trim();
    if (!name) return;
    if (adHocPeople.some((person) => person.name.toLowerCase() === name.toLowerCase())) {
      setMessage("Each person needs a unique name.");
      return;
    }
    setAdHocPeople([...adHocPeople, { id: newId(), name }]);
    setPersonName("");
    setMessage("");
  }

  function updateItem(id: string, patch: Partial<Item>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  const parsedTax = parseOptionalCents(tax);
  const parsedTip = parseOptionalCents(tip);
  const parsedFee = parseOptionalCents(fee);
  const parsedDiscount = parseOptionalCents(discount);
  const parsedItems = items.map((item) => ({ ...item, parsed: parseAmountToCents(item.amount) }));
  const itemsSubtotalCents = parsedItems.reduce(
    (sum, item) => sum + ("cents" in item.parsed ? item.parsed.cents : 0),
    0,
  );
  const ready =
    items.length > 0 &&
    !("error" in parsedTax) &&
    !("error" in parsedTip) &&
    !("error" in parsedFee) &&
    !("error" in parsedDiscount) &&
    parsedItems.every((item) => item.name.trim() && !("error" in item.parsed) && item.people.length > 0);
  let shares: ReturnType<typeof splitReceipt> | null = null;
  if (
    ready &&
    "cents" in parsedTax &&
    "cents" in parsedTip &&
    "cents" in parsedFee &&
    "cents" in parsedDiscount
  ) {
    try {
      shares = splitReceipt(
        parsedItems.map((item) => ({
          name: item.name,
          cents: "cents" in item.parsed ? item.parsed.cents : 0,
          people: item.people,
        })),
        parsedTax.cents,
        {
          tipCents: parsedTip.cents,
          feeCents: parsedFee.cents,
          discountCents: parsedDiscount.cents,
          extraSplitMode,
        },
      );
    } catch {
      shares = null;
    }
  }

  function applyTipPreset(pct: number) {
    const cents = Math.round((itemsSubtotalCents * pct) / 100);
    setTip(formatCents(cents));
  }

  async function copySplit() {
    if (!shares) return;
    const summary = people.filter((person) => shares.has(person.id)).map((person) => `${person.name}: $${formatCents(shares!.get(person.id)!.total)}`).join("\n");
    try {
      await navigator.clipboard.writeText(`Receipt split\n${summary}`);
      setMessage("Split copied to clipboard.");
    } catch {
      setMessage("Could not copy the split. Please copy the totals manually.");
    }
  }

  function handleShareToGroup() {
    if (
      !activeGroup ||
      !shares ||
      "error" in parsedTax ||
      "error" in parsedTip ||
      "error" in parsedFee ||
      "error" in parsedDiscount
    ) {
      return;
    }
    const receiptTitle = title.trim() || "Shared receipt";
    setMessage("");
    startShare(async () => {
      const res = await shareReceiptAction({
        groupId: activeGroup.id,
        title: receiptTitle,
        receiptDate: receiptDate || new Date().toLocaleDateString("en-CA"),
        taxCents: parsedTax.cents,
        tipCents: parsedTip.cents,
        feeCents: parsedFee.cents,
        discountCents: parsedDiscount.cents,
        extraSplitMode,
        imageDataUrl,
        paidBy: paidBy || currentUserId,
        items: parsedItems.map((item) => ({
          name: item.name.trim(),
          amountCents: "cents" in item.parsed ? item.parsed.cents : 0,
          assigneeIds: item.people,
        })),
      });
      if ("error" in res) {
        setMessage(res.error);
      } else {
        router.push(`/groups/${res.groupId}`);
      }
    });
  }

  return (
    <main className="min-h-dvh bg-gradient-to-b from-accent-50/60 to-white px-5 pb-12 pt-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-accent-700">Expenses / Shared</p>
          <h1 className="mt-1 font-display text-3xl font-semibold text-slate-900">Split a receipt</h1>
        </div>
      </div>

      {/* Group selector */}
      <section className="mt-6 border-t border-slate-200 pt-5" aria-labelledby="group-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="group-heading" className="font-display text-lg font-semibold">Group</h2>
          <Link href="/groups" className="inline-flex items-center gap-1 text-xs font-semibold text-accent-700 hover:underline">
            <Users size={14} /> Manage groups
          </Link>
        </div>
        <select
          aria-label="Share with group"
          value={selectedGroupId}
          onChange={(event) => handleGroupChange(event.target.value)}
          className={`${field} mt-2.5`}
        >
          <option value="">Personal / ad-hoc split (not saved)</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} ({g.members.length} {g.members.length === 1 ? "member" : "members"})
            </option>
          ))}
        </select>
        {activeGroup && (
          <div className="mt-3 grid grid-cols-1 gap-2.5">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Receipt title (e.g. Dinner at Mario's)"
              aria-label="Receipt title"
              maxLength={80}
              className={field}
            />
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs font-medium text-slate-600">
                Paid by
                <select
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                  className={`${field} mt-1`}
                >
                  {activeGroup.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">
                Date
                <input
                  type="date"
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className={`${field} mt-1`}
                />
              </label>
            </div>
          </div>
        )}
      </section>

      <section className="mt-6 border-t border-slate-200 pt-5" aria-labelledby="receipt-heading">
        <div className="flex items-center justify-between gap-3"><h2 id="receipt-heading" className="font-display text-lg font-semibold">Receipt</h2><label className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent-600 px-3 py-2 text-sm font-semibold text-white hover:bg-accent-700 ${reading ? "pointer-events-none opacity-60" : ""}`}><Camera size={16} />{reading ? (ocrProgress !== null ? `Reading ${ocrProgress}%...` : "Reading...") : "Scan photo"}<input type="file" accept="image/*" capture="environment" className="sr-only" disabled={reading} onChange={(event) => { const file = event.target.files?.[0]; if (file) void readImage(file); event.target.value = ""; }} /></label></div>
        {imageDataUrl && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageDataUrl} alt="Receipt preview" className="h-12 w-12 rounded-lg object-cover ring-1 ring-slate-200" />
              <span className="text-xs font-medium text-slate-600">Photo attached to split</span>
            </div>
            <button type="button" onClick={() => setImageDataUrl(null)} className="text-xs font-semibold text-slate-400 hover:text-red-600">
              Remove
            </button>
          </div>
        )}
        <details className="mt-4 text-sm text-slate-600"><summary className="cursor-pointer font-medium">Paste receipt text</summary><textarea value={receiptText} onChange={(event) => setReceiptText(event.target.value)} aria-label="Receipt text" rows={5} className={`${field} mt-3`} /><button type="button" onClick={() => importText(receiptText)} className="mt-2 font-semibold text-accent-700">Read text</button></details>
      </section>

      <section className="mt-6 border-t border-slate-200 pt-5" aria-labelledby="people-heading">
        <h2 id="people-heading" className="font-display text-lg font-semibold">People</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {people.map((person) => (
            <span key={person.id} className="inline-flex items-center gap-1 rounded-lg bg-accent-50 px-3 py-1.5 text-sm font-medium text-accent-700">
              {person.name}
              {!activeGroup && (
                <button
                  type="button"
                  title={`Remove ${person.name}`}
                  aria-label={`Remove ${person.name}`}
                  className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded text-accent-700 hover:bg-accent-100"
                  onClick={() => {
                    setAdHocPeople(adHocPeople.filter((entry) => entry.id !== person.id));
                    setItems(items.map((item) => ({ ...item, people: item.people.filter((id) => id !== person.id) })));
                  }}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </span>
          ))}
        </div>
        {!activeGroup && (
          <div className="mt-3 flex gap-2">
            <input value={personName} onChange={(event) => setPersonName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addPerson(); } }} className={field} placeholder="Person's name" aria-label="Person's name" />
            <button type="button" onClick={addPerson} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Plus size={16} /> Add</button>
          </div>
        )}
      </section>

      <section className="mt-6 border-t border-slate-200 pt-5" aria-labelledby="items-heading">
        <div className="flex items-center justify-between"><h2 id="items-heading" className="font-display text-lg font-semibold">Items</h2><button type="button" onClick={() => setItems([...items, { id: newId(), name: "", amount: "", people: [] }])} className="inline-flex items-center gap-1 text-sm font-semibold text-accent-700"><Plus size={16} /> Add item</button></div>
        {items.length === 0 && <p className="mt-3 text-sm text-slate-500">No items yet.</p>}
        <div className="mt-2 divide-y divide-slate-100">{items.map((item, index) => <div key={item.id} className="py-4"><div className="flex gap-2"><input className={field} aria-label={`Item ${index + 1} name`} placeholder="Item name" value={item.name} onChange={(event) => updateItem(item.id, { name: event.target.value })} /><input className={`${field} max-w-24`} aria-label={`Item ${index + 1} price`} inputMode="decimal" placeholder="0.00" value={item.amount} onChange={(event) => updateItem(item.id, { amount: event.target.value })} /><button type="button" title="Remove item" aria-label={`Remove item ${index + 1}`} className={iconButton} onClick={() => setItems(items.filter((entry) => entry.id !== item.id))}><Trash2 size={17} /></button></div><fieldset className="mt-3"><legend className="text-xs font-medium text-slate-500">Assign to</legend><div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{people.map((person) => <label key={person.id} className="inline-flex items-center gap-1.5 text-sm text-slate-700"><input type="checkbox" checked={item.people.includes(person.id)} onChange={(event) => updateItem(item.id, { people: event.target.checked ? [...item.people, person.id] : item.people.filter((id) => id !== person.id) })} className="accent-emerald-600" />{person.name}</label>)}</div></fieldset></div>)}</div>
        <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
            Tax
            <input className={`${field} max-w-28`} inputMode="decimal" value={tax} onChange={(event) => setTax(event.target.value)} aria-label="Tax amount" />
          </label>
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-slate-700">Tip</span>
              <input className={`${field} max-w-28`} inputMode="decimal" value={tip} onChange={(event) => setTip(event.target.value)} aria-label="Tip amount" />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[0, 15, 18, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyTipPreset(pct)}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-accent-100 hover:text-accent-700"
                >
                  {pct}%
                </button>
              ))}
              <button
                type="button"
                onClick={() => setExtraSplitMode((m) => (m === "proportional" ? "equal" : "proportional"))}
                className="ml-auto rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Split tip/fees: {extraSplitMode === "proportional" ? "Proportional" : "Equal"}
              </button>
            </div>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
            Delivery / service fee
            <input className={`${field} max-w-28`} inputMode="decimal" value={fee} onChange={(event) => setFee(event.target.value)} aria-label="Fee amount" />
          </label>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold text-slate-700">
            Discount / coupon
            <input className={`${field} max-w-28`} inputMode="decimal" value={discount} onChange={(event) => setDiscount(event.target.value)} aria-label="Discount amount" />
          </label>
        </div>
      </section>

      <section className="mt-7 border-t border-slate-200 pt-5" aria-labelledby="totals-heading">
        <div className="flex items-center justify-between">
          <h2 id="totals-heading" className="font-display text-lg font-semibold">Who owes what</h2>
          {shares && (
            <button type="button" onClick={() => void copySplit()} className="inline-flex items-center gap-1 text-sm font-semibold text-accent-700">
              <Clipboard size={16} /> Copy
            </button>
          )}
        </div>
        {shares ? (
          <>
            <div className="mt-2 divide-y divide-slate-100">
              {people.map((person) => {
                const share = shares?.get(person.id);
                return share ? (
                  <div key={person.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-slate-900">{person.name}</p>
                      <p className="text-xs text-slate-500">
                        Items ${formatCents(share.subtotal)} + tax ${formatCents(share.tax)}
                        {share.tip > 0 ? ` + tip $${formatCents(share.tip)}` : ""}
                        {share.fee > 0 ? ` + fee $${formatCents(share.fee)}` : ""}
                        {share.discount > 0 ? ` − disc $${formatCents(share.discount)}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-display font-semibold">${formatCents(share.total)}</span>
                  </div>
                ) : null;
              })}
            </div>
            {activeGroup && (
              <button
                type="button"
                disabled={sharing}
                onClick={handleShareToGroup}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-600 py-3.5 text-sm font-semibold text-white hover:bg-accent-700 disabled:opacity-60"
              >
                <Share2 size={16} />
                {sharing ? "Sharing..." : `Share with ${activeGroup.name}`}
              </button>
            )}
          </>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Add valid prices and assign every item to see totals.</p>
        )}
      </section>
      {message && <p role="status" className="mt-5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{message}</p>}
    </main>
  );
}