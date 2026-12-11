export type ReceiptItem = {
  name: string;
  cents: number;
  people: string[];
};

export type ParsedReceipt = {
  items: ReceiptItem[];
  taxCents: number | null;
  tipCents?: number | null;
  feeCents?: number | null;
  discountCents?: number | null;
};

export type SplitOptions = {
  tipCents?: number;
  feeCents?: number;
  discountCents?: number;
  extraSplitMode?: "proportional" | "equal";
};

export type PersonReceiptShare = {
  subtotal: number;
  tax: number;
  tip: number;
  fee: number;
  discount: number;
  total: number;
};

function parseCentsToken(raw: string): number {
  const cleaned = raw.replace(",", ".").split(".");
  return Number(cleaned[0]) * 100 + Number(cleaned[1]);
}

export function parseReceipt(text: string): ParsedReceipt {
  const items: ReceiptItem[] = [];
  let taxCents: number | null = null;
  let tipCents: number | null = null;
  let feeCents: number | null = null;
  let discountCents: number | null = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^(.+?)\s+(-?)\$?(\d+[.,]\d{2})\s*$/);
    if (!match) continue;

    const rawName = match[1].trim();
    const isNegative = match[2] === "-";
    const cents = parseCentsToken(match[3]);
    if (!Number.isSafeInteger(cents) || cents <= 0) continue;

    if (/\b(?:sales\s+tax|tax|vat|gst|hst)\b/i.test(rawName)) {
      taxCents = (taxCents ?? 0) + cents;
    } else if (/\b(?:tip|gratuity)\b/i.test(rawName)) {
      tipCents = (tipCents ?? 0) + cents;
    } else if (/\b(?:delivery|service|convenience|processing|bag)\s*fee\b/i.test(rawName)) {
      feeCents = (feeCents ?? 0) + cents;
    } else if (isNegative || /\b(?:discount|coupon|promo|savings|off)\b/i.test(rawName)) {
      discountCents = (discountCents ?? 0) + cents;
    } else if (
      !/\b(?:sub\s*total|total|balance|change|cash|credit|debit|tender|visa|mastercard|amex)\b/i.test(
        rawName,
      )
    ) {
      // Normalize leading quantity prefixes like "2x Tacos" or "2 x Tacos"
      const qtyMatch = rawName.match(/^(\d+)\s*[xX@]\s+(.+)$/);
      const name = qtyMatch ? `${qtyMatch[1]}x ${qtyMatch[2].trim()}` : rawName;
      items.push({ name, cents, people: [] });
    }
  }

  return {
    items,
    taxCents,
    ...(tipCents !== null ? { tipCents } : {}),
    ...(feeCents !== null ? { feeCents } : {}),
    ...(discountCents !== null ? { discountCents } : {}),
  };
}

function allocateCents(
  totalCents: number,
  weights: number[],
  mode: "proportional" | "equal",
): number[] {
  if (totalCents === 0 || weights.length === 0) return weights.map(() => 0);
  const effectiveWeights = mode === "equal" ? weights.map(() => 1) : weights;
  const denom = BigInt(effectiveWeights.reduce((a, b) => a + b, 0));
  if (denom === BigInt(0)) return weights.map(() => 0);

  const parts = effectiveWeights.map((w, index) => {
    const num = BigInt(totalCents) * BigInt(w);
    return { index, share: Number(num / denom), remainder: num % denom };
  });
  const remaining = totalCents - parts.reduce((sum, p) => sum + p.share, 0);
  [...parts]
    .sort((a, b) =>
      a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1,
    )
    .slice(0, remaining)
    .forEach((p) => {
      p.share += 1;
    });
  return parts.map((p) => p.share);
}

export function splitReceipt(
  items: ReceiptItem[],
  taxCents: number,
  options: SplitOptions = {},
): Map<string, PersonReceiptShare> {
  const tipCents = options.tipCents ?? 0;
  const feeCents = options.feeCents ?? 0;
  const discountCents = options.discountCents ?? 0;
  const extraMode = options.extraSplitMode ?? "proportional";

  if (
    !Number.isSafeInteger(taxCents) ||
    taxCents < 0 ||
    !Number.isSafeInteger(tipCents) ||
    tipCents < 0 ||
    !Number.isSafeInteger(feeCents) ||
    feeCents < 0 ||
    !Number.isSafeInteger(discountCents) ||
    discountCents < 0 ||
    !items.length
  ) {
    throw new Error("Invalid receipt");
  }

  const subtotals = new Map<string, number>();
  for (const item of items) {
    const people = [...new Set(item.people)];
    if (!people.length || !Number.isSafeInteger(item.cents) || item.cents <= 0) {
      throw new Error("Assign every item");
    }
    const base = Math.floor(item.cents / people.length);
    const remainder = item.cents % people.length;
    people.forEach((person, index) =>
      subtotals.set(person, (subtotals.get(person) ?? 0) + base + (index < remainder ? 1 : 0)),
    );
  }

  const entries = [...subtotals.entries()];
  const weights = entries.map(([, amount]) => amount);
  const subtotal = weights.reduce((sum, amount) => sum + amount, 0);
  if (discountCents > subtotal) {
    throw new Error("Discount cannot exceed items subtotal");
  }
  if (!Number.isSafeInteger(subtotal + taxCents + tipCents + feeCents)) {
    throw new Error("Receipt total is too large");
  }

  const taxAlloc = allocateCents(taxCents, weights, "proportional");
  const tipAlloc = allocateCents(tipCents, weights, extraMode);
  const feeAlloc = allocateCents(feeCents, weights, extraMode);
  const discountAlloc = allocateCents(discountCents, weights, "proportional");

  return new Map(
    entries.map(([person, amount], i) => {
      const tax = taxAlloc[i];
      const tip = tipAlloc[i];
      const fee = feeAlloc[i];
      const discount = discountAlloc[i];
      return [
        person,
        {
          subtotal: amount,
          tax,
          tip,
          fee,
          discount,
          total: amount + tax + tip + fee - discount,
        },
      ];
    }),
  );
}