import type { Direction, Entry, Karma, LoanView, Person, PersonSummary } from './types';

export const DAY = 24 * 60 * 60 * 1000;

/** Builds loan views (paid / remaining / status) from raw entries. */
export function buildLoans(entries: Entry[], now = Date.now()): Map<string, LoanView> {
  const loans = new Map<string, LoanView>();
  for (const e of entries) {
    if (e.kind !== 'loan' || !e.direction) continue;
    loans.set(e.id, {
      ...e,
      kind: 'loan',
      direction: e.direction,
      paid: 0,
      remaining: e.amount,
      status: 'active',
      settledAt: null,
      payments: [],
      overdue: false,
    });
  }
  const payments = entries.filter((e) => e.kind === 'payment' && e.loanId).sort((a, b) => a.date - b.date);
  for (const p of payments) {
    const loan = loans.get(p.loanId!);
    if (!loan) continue;
    loan.payments.push(p);
    loan.paid += p.amount;
    if (loan.paid >= loan.amount && loan.settledAt === null) loan.settledAt = p.date;
  }
  for (const loan of loans.values()) {
    loan.remaining = Math.max(0, loan.amount - loan.paid);
    loan.status = loan.remaining === 0 ? 'settled' : loan.paid > 0 ? 'partial' : 'active';
    loan.overdue = loan.status !== 'settled' && loan.dueDate !== null && loan.dueDate < startOfDay(now);
  }
  return loans;
}

export function startOfDay(ts: number) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Private "Karma / Reliability" score for how a person pays ME back.
 * Blends on-time rate (50%), payback speed (30%) and current overdue debt (20%).
 */
export function computeKarma(loans: LoanView[], now = Date.now()): Karma | null {
  const lent = loans.filter((l) => l.direction === 'lent');
  const settled = lent.filter((l) => l.status === 'settled' && l.settledAt !== null).sort((a, b) => a.settledAt! - b.settledAt!);
  const overdue = lent.filter((l) => l.overdue);
  if (settled.length === 0 && overdue.length === 0) return null;

  const onTime = (l: LoanView) =>
    l.dueDate !== null ? l.settledAt! <= l.dueDate + DAY : l.settledAt! - l.date <= 30 * DAY;

  const days = settled.map((l) => Math.max(0, (l.settledAt! - l.date) / DAY));
  const avgDays = days.length ? days.reduce((a, b) => a + b, 0) / days.length : null;
  const onTimeRate = settled.length ? settled.filter(onTime).length / settled.length : null;

  let streak = 0;
  for (let i = settled.length - 1; i >= 0; i--) {
    if (onTime(settled[i])) streak++;
    else break;
  }

  const overdueDays = overdue.reduce((s, l) => s + Math.max(1, (now - (l.dueDate ?? now)) / DAY), 0);
  const overduePenalty = Math.min(100, overdue.length * 20 + overdueDays * 1.5);
  const speed = avgDays === null ? 50 : clamp(100 - avgDays * 2, 0, 100);
  const rate = onTimeRate === null ? 0.5 : onTimeRate;
  const score = Math.round(clamp(rate * 100 * 0.5 + speed * 0.3 + (100 - overduePenalty) * 0.2, 0, 100));

  const [tier, emoji]: [Karma['tier'], string] =
    score >= 85 ? ['gold', '🏆'] : score >= 70 ? ['reliable', '🤝'] : score >= 50 ? ['getting', '🌤️'] : ['slow', '🐢'];

  return {
    score,
    tier,
    emoji,
    avgDays,
    onTimeRate,
    streak,
    settledCount: settled.length,
    overdueCount: overdue.length,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface LedgerSnapshot {
  loans: Map<string, LoanView>;
  summaries: PersonSummary[];
  totals: { owedToMe: number; iOwe: number; net: number; activeCount: number; overdueCount: number };
}

export function snapshot(people: Person[], entries: Entry[], now = Date.now()): LedgerSnapshot {
  const loans = buildLoans(entries, now);
  const byPerson = new Map<string, PersonSummary>();
  for (const p of people) {
    byPerson.set(p.id, { person: p, owedToMe: 0, iOwe: 0, net: 0, activeLoans: [], lastActivity: p.createdAt, karma: null });
  }
  for (const e of entries) {
    const s = byPerson.get(e.personId);
    if (s && e.date > s.lastActivity) s.lastActivity = e.date;
  }
  const loansByPerson = new Map<string, LoanView[]>();
  for (const l of loans.values()) {
    const list = loansByPerson.get(l.personId) ?? [];
    list.push(l);
    loansByPerson.set(l.personId, list);
    const s = byPerson.get(l.personId);
    if (!s || l.status === 'settled') continue;
    s.activeLoans.push(l);
    if (l.direction === 'lent') s.owedToMe += l.remaining;
    else s.iOwe += l.remaining;
  }
  let owedToMe = 0;
  let iOwe = 0;
  let activeCount = 0;
  let overdueCount = 0;
  for (const s of byPerson.values()) {
    s.net = s.owedToMe - s.iOwe;
    s.karma = computeKarma(loansByPerson.get(s.person.id) ?? [], now);
    s.activeLoans.sort((a, b) => a.date - b.date);
    owedToMe += s.owedToMe;
    iOwe += s.iOwe;
    activeCount += s.activeLoans.length;
    overdueCount += s.activeLoans.filter((l) => l.overdue).length;
  }
  const summaries = [...byPerson.values()].sort((a, b) => b.lastActivity - a.lastActivity);
  return { loans, summaries, totals: { owedToMe, iOwe, net: owedToMe - iOwe, activeCount, overdueCount } };
}

/** Splits a lump-sum repayment across open loans of one direction, oldest first (FIFO). */
export function allocateFifo(openLoans: LoanView[], direction: Direction, amount: number) {
  const out: { loanId: string; amount: number }[] = [];
  let left = amount;
  for (const l of openLoans.filter((x) => x.direction === direction && x.remaining > 0).sort((a, b) => a.date - b.date)) {
    if (left <= 0) break;
    const take = Math.min(left, l.remaining);
    out.push({ loanId: l.id, amount: take });
    left -= take;
  }
  return out;
}
