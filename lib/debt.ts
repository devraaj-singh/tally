export type UnsettledObligation = {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
};

export type SimplifiedTransfer = {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
};

/**
 * Computes the minimal set of transfers to settle all unsettled obligations in a group.
 * All amounts are integer cents; total conserved exactly.
 */
export function simplifyDebts(obligations: UnsettledObligation[]): SimplifiedTransfer[] {
  const net = new Map<string, number>();

  for (const ob of obligations) {
    if (ob.fromUserId === ob.toUserId || ob.amountCents <= 0) continue;
    net.set(ob.fromUserId, (net.get(ob.fromUserId) ?? 0) - ob.amountCents);
    net.set(ob.toUserId, (net.get(ob.toUserId) ?? 0) + ob.amountCents);
  }

  const debtors: { userId: string; cents: number }[] = [];
  const creditors: { userId: string; cents: number }[] = [];

  for (const [userId, balance] of net.entries()) {
    if (balance < 0) debtors.push({ userId, cents: -balance });
    else if (balance > 0) creditors.push({ userId, cents: balance });
  }

  debtors.sort((a, b) => b.cents - a.cents || a.userId.localeCompare(b.userId));
  creditors.sort((a, b) => b.cents - a.cents || a.userId.localeCompare(b.userId));

  const transfers: SimplifiedTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const amount = Math.min(debtors[i].cents, creditors[j].cents);
    if (amount > 0) {
      transfers.push({
        fromUserId: debtors[i].userId,
        toUserId: creditors[j].userId,
        amountCents: amount,
      });
    }
    debtors[i].cents -= amount;
    creditors[j].cents -= amount;
    if (debtors[i].cents === 0) i++;
    if (creditors[j].cents === 0) j++;
  }

  return transfers;
}

/** Builds a payment link from a handle like "@alice" (Venmo) or "$alice" (Cash App). */
export function buildPaymentLink(
  paymentHandle: string | null | undefined,
  amountDollars: string,
  note: string,
): { label: string; href: string } | null {
  const handle = paymentHandle?.trim();
  if (!handle) return null;
  if (handle.startsWith("$") && handle.length > 1) {
    return {
      label: `Pay via Cash App (${handle})`,
      href: `https://cash.app/${encodeURIComponent(handle)}/${encodeURIComponent(amountDollars)}`,
    };
  }
  if (handle.startsWith("@") && handle.length > 1) {
    const user = handle.slice(1);
    return {
      label: `Pay via Venmo (${handle})`,
      href: `https://venmo.com/${encodeURIComponent(user)}?txn=pay&amount=${encodeURIComponent(amountDollars)}&note=${encodeURIComponent(note)}`,
    };
  }
  if (/^https?:\/\//i.test(handle)) {
    return { label: "Open payment link", href: handle };
  }
  return null;
}
