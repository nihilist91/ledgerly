export const ME = '__me__';

/**
 * Splits `total` (minor units) equally between `ids`, distributing leftover cents
 * one at a time from the front of the list (put ME first so you absorb the rounding).
 */
export function equalSplit(total: number, ids: string[]): Map<string, number> {
  const out = new Map<string, number>();
  if (!ids.length || total <= 0) return out;
  const base = Math.floor(total / ids.length);
  let rest = total - base * ids.length;
  for (const id of ids) {
    out.set(id, base + (rest > 0 ? 1 : 0));
    if (rest > 0) rest--;
  }
  return out;
}

export interface SplitPlanInput {
  total: number;
  participants: string[]; // person ids (not including ME)
  includeMe: boolean;
  payer: string; // ME or a participant id
  shares: Map<string, number>; // id (or ME) -> amount
}

export type SplitLoan = { personId: string; direction: 'lent' | 'borrowed'; amount: number };

/** Turns a split into ledger entries from MY point of view. */
export function planSplit({ participants, includeMe, payer, shares }: SplitPlanInput): SplitLoan[] {
  if (payer === ME) {
    // I paid: everyone else owes me their share.
    return participants.map((id) => ({ personId: id, direction: 'lent' as const, amount: shares.get(id) ?? 0 })).filter((l) => l.amount > 0);
  }
  // A friend paid: I only owe them my own share. Debts between other people aren't on my ledger.
  const mine = includeMe ? shares.get(ME) ?? 0 : 0;
  return mine > 0 ? [{ personId: payer, direction: 'borrowed', amount: mine }] : [];
}
