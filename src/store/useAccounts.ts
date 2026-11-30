import { useMemo } from 'react';
import { accountBalance, accountTxns, type AccountData } from '@/lib/accounts';
import type { Account } from '@/lib/walletTypes';
import { useLedger } from './useLedger';
import { useMoney } from './useMoney';

/** All data that can move an account's balance, from both stores. */
export function useAccountData(): AccountData {
  const accounts = useMoney((s) => s.accounts);
  const expenses = useMoney((s) => s.expenses);
  const receipts = useMoney((s) => s.incomeReceipts);
  const incomes = useMoney((s) => s.incomes);
  const moves = useMoney((s) => s.accountMoves);
  const jarMoves = useMoney((s) => s.jarMoves);
  const jars = useMoney((s) => s.jars);
  const entries = useLedger((s) => s.entries);
  const people = useLedger((s) => s.people);
  return useMemo(
    () => ({ accounts, expenses, receipts, incomes, moves, jarMoves, jars, entries, people }),
    [accounts, expenses, receipts, incomes, moves, jarMoves, jars, entries, people],
  );
}

export function useBalances() {
  const d = useAccountData();
  return useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const a of d.accounts) {
      const b = accountBalance(a, d);
      map.set(a.id, b);
      if (!a.archived) total += b;
    }
    return { map, total, data: d };
  }, [d]);
}

export function useAccountTxns(account: Account | undefined) {
  const d = useAccountData();
  return useMemo(() => (account ? accountTxns(account, d) : []), [account, d]);
}

/** The account to pre-select: the saved default if it still exists, else the first active one. */
export function useDefaultAccountId(preferKind?: Account['kind']): string | null {
  const accounts = useMoney((s) => s.accounts);
  const def = useLedger((s) => s.settings.defaultAccountId);
  const active = accounts.filter((a) => !a.archived);
  if (preferKind) {
    const k = active.find((a) => a.kind === preferKind);
    if (k) return k.id;
  }
  return active.find((a) => a.id === def)?.id ?? active[0]?.id ?? null;
}
