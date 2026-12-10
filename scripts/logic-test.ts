import { evaluate, evaluateLive } from '../src/lib/calc';
import { buildLoans, snapshot, allocateFifo, computeKarma, DAY } from '../src/lib/ledger';
import { formatMoney } from '../src/lib/money';
import assert from 'node:assert';
assert.equal(evaluate('120 / 3'), 40);
assert.equal(evaluate('120÷3'), 40);
assert.equal(evaluate('450+75×2'), 600);
assert.equal(evaluate('(100+20)×10%'), 12);
assert.equal(evaluate('-5+10'), 5);
assert.equal(evaluate('1/0'), null);
assert.equal(evaluate('2..3'), null);
assert.equal(evaluateLive('120÷'), 120);
assert.equal(evaluateLive('(100+20'), 120);
assert.equal(evaluate('10÷3'), 3.33);
assert.equal(formatMoney(125000,'MAD'), '1,250 DH');
assert.equal(formatMoney(-4050,'USD'), '−$40.50');
assert.equal(formatMoney(1234567,'EUR',{compact:true}), '€12.3K');
const now = Date.now();
const P = (id:string)=>({id,name:id,phone:null,avatarUri:null,color:'#000',createdAt:0});
const L = (id:string,pid:string,dir:'lent'|'borrowed',amt:number,date:number,due:number|null=null)=>({id,personId:pid,kind:'loan' as const,direction:dir,amount:amt,note:null,date,dueDate:due,loanId:null,createdAt:date});
const Pay = (id:string,loan:string,pid:string,dir:'lent'|'borrowed',amt:number,date:number)=>({id,personId:pid,kind:'payment' as const,direction:dir,amount:amt,note:null,date,dueDate:null,loanId:loan,createdAt:date});
// lent 100, got 40 back -> 60 remaining, partial
let entries:any[] = [L('l1','a','lent',10000,now-10*DAY), Pay('p1','l1','a','lent',4000,now-5*DAY)];
let loans = buildLoans(entries);
assert.equal(loans.get('l1')!.remaining, 6000); assert.equal(loans.get('l1')!.status,'partial');
// mutual: a owes me 60, I owe a 25
entries.push(L('l2','a','borrowed',2500,now-2*DAY));
let snap = snapshot([P('a')], entries);
assert.equal(snap.totals.owedToMe,6000); assert.equal(snap.totals.iOwe,2500); assert.equal(snap.totals.net,3500);
// FIFO
const fifo = allocateFifo([...buildLoans([L('x1','b','lent',1000,1),L('x2','b','lent',3000,2)]).values()],'lent',2500);
assert.deepEqual(fifo,[{loanId:'x1',amount:1000},{loanId:'x2',amount:1500}]);
// karma: two fast on-time settlements
const ke = [L('k1','c','lent',1000,now-20*DAY,now-10*DAY),Pay('kp1','k1','c','lent',1000,now-18*DAY),L('k2','c','lent',1000,now-9*DAY),Pay('kp2','k2','c','lent',1000,now-8*DAY)];
const k = computeKarma([...buildLoans(ke).values()])!;
console.log('karma good', k);
assert.ok(k.score>=85 && k.streak===2);
const bad = computeKarma([...buildLoans([L('z','d','lent',1000,now-60*DAY,now-30*DAY)]).values()])!;
console.log('karma overdue', bad.score, bad.tier);
assert.ok(bad.score<50);
// overdue flag
assert.equal(buildLoans([L('o','e','lent',100,now-5*DAY,now-2*DAY)]).get('o')!.overdue,true);
console.log('ALL TESTS PASSED');

// ---------- group split ----------
import { equalSplit, planSplit, ME } from '../src/lib/split';
{
  const eq = equalSplit(10000, [ME, 'a', 'b']); // 100.00 / 3
  assert.equal([...eq.values()].reduce((x, y) => x + y, 0), 10000);
  assert.equal(eq.get(ME), 3334); // I absorb the extra cent
  assert.equal(eq.get('a'), 3333);
  const iPaid = planSplit({ total: 10000, participants: ['a', 'b'], includeMe: true, payer: ME, shares: eq });
  assert.deepEqual(iPaid, [
    { personId: 'a', direction: 'lent', amount: 3333 },
    { personId: 'b', direction: 'lent', amount: 3333 },
  ]);
  const aPaid = planSplit({ total: 10000, participants: ['a', 'b'], includeMe: true, payer: 'a', shares: eq });
  assert.deepEqual(aPaid, [{ personId: 'a', direction: 'borrowed', amount: 3334 }]);
  const coveredOthers = planSplit({ total: 6000, participants: ['a', 'b'], includeMe: false, payer: ME, shares: equalSplit(6000, ['a', 'b']) });
  assert.equal(coveredOthers.length, 2);
  assert.equal(coveredOthers[0].amount, 3000);
  console.log('split OK');
}

// ---------- wallet ----------
import { budgetUsage, crossedBudgets, monthTotals, parseQty, priceChange, priceHistory, pricePoint, billStatus, frequentItems, shiftMonth } from '../src/lib/wallet';
{

  const D = 86400000;
  const base = new Date(2026, 10, 15, 12).getTime(); // 15 Nov 2026
  const ex = (id: string, name: string, amount: number, category: any, date: number, extra: any = {}) => ({ id, name, amount, category, date, tripId: null, billId: null, period: null, qty: null, note: null, createdAt: date, ...extra });
  const list: any[] = [
    ex('1', 'Tomatoes', 1200, 'food', base - 20 * D, { tripId: 't1', qty: '2 kg' }), // 6/kg, Oct
    ex('2', 'Tomatoes', 2100, 'food', base, { tripId: 't2', qty: '3 kg' }), // 7/kg
    ex('3', 'Bread', 400, 'food', base, { tripId: 't2' }),
    ex('4', 'Taxi', 1500, 'transport', base),
    ex('5', 'Electricity', 25000, 'bills', base - 5 * D, { billId: 'b1', period: '2026-11' }),
  ];
  const nov = monthTotals(list, '2026-11');
  assert.equal(nov.total, 2100 + 400 + 1500 + 25000);
  assert.equal(nov.souk, 2500);
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.deepEqual(parseQty('2 kg'), { n: 2, unit: 'kg' });
  assert.deepEqual(parseQty('1,5 L'), { n: 1.5, unit: 'L' });
  assert.equal(parseQty('a bag'), null);
  const hist = priceHistory(list, '  tomatoes ', '2');
  assert.equal(hist.length, 1);
  assert.equal(hist[0].unitPrice, 600);
  const ch = priceChange(pricePoint(list[1]), hist[0])!;
  assert.ok(Math.abs(ch - 1 / 6) < 0.001, 'tomatoes +16.7%');
  // budgets: food 2600 limit → 2500 spent = near; adding 200 → over
  const budgets = { food: 2600, all: 100000 };
  const u = budgetUsage(budgets, nov);
  assert.equal(u[0].key, 'all');
  assert.equal(u.find((x) => x.key === 'food')!.state, 'near');
  const after = monthTotals([...list, ex('6', 'Mint', 200, 'food', base, { tripId: 't2' })], '2026-11');
  const crossed = crossedBudgets(budgets, nov, after, 'food');
  assert.equal(crossed.length, 1);
  assert.equal(crossed[0].state, 'over');
  // bills
  const bill = { id: 'b1', name: 'Electricity', amount: 25000, dueDay: 10, category: 'bills', active: true, createdAt: 0 } as any;
  assert.ok(billStatus(bill, list, base).paid, 'paid this month');
  const dec = billStatus(bill, list, new Date(2026, 11, 12, 9).getTime());
  assert.equal(dec.paid, undefined);
  assert.equal(dec.daysLeft, -2);
  assert.deepEqual(frequentItems(list, new Set(['bread'])), ['Tomatoes']);
  console.log('wallet OK');
}

// ---------- i18n completeness ----------
import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { ar } from '../src/i18n/ar';
{
  const ph = (s: string) => (s.match(/\{[a-z]+\}/gi) ?? []).sort().join(',');
  for (const [lang, dict] of [['fr', fr], ['ar', ar]] as const) {
    for (const k of Object.keys(en) as (keyof typeof en)[]) {
      assert.ok(dict[k], `${lang} missing ${k}`);
      assert.equal(ph(dict[k]), ph(en[k]), `${lang} placeholders differ for ${k}`);
    }
  }
  console.log(`i18n OK (${Object.keys(en).length} keys × 3 languages)`);
}

// ---------- v1.3: repeating schedules, income, Dart ----------
import { addMonths, dartStatus, incomeStatus, isDueMonth, monthIncome, nextDueMonth } from '../src/lib/wallet';
{
  assert.equal(isDueMonth(2, '2026-10', '2026-12'), true);
  assert.equal(isDueMonth(2, '2026-10', '2026-11'), false);
  assert.equal(isDueMonth(2, '2026-10', '2026-08'), true); // works backwards too
  assert.equal(nextDueMonth(2, '2026-10', '2026-11'), '2026-12');
  assert.equal(nextDueMonth(3, '2026-12', '2027-01'), '2027-03');
  // 31 Jan + 1 month clamps to 28 Feb
  const feb = new Date(addMonths(new Date(2027, 0, 31, 12).getTime(), 1));
  assert.equal(feb.getMonth(), 1);
  assert.equal(feb.getDate(), 28);

  const salary = { id: 's', name: 'Salary', amount: 679895, everyMonths: 1, day: 28, anchorMonth: null, active: true, createdAt: 0 };
  const prime = { id: 'p', name: 'Prime', amount: 767133, everyMonths: 2, day: 30, anchorMonth: '2026-10', active: true, createdAt: 0 };
  const receipts = [{ id: 'r1', incomeId: 's', period: '2026-12', amount: 679895, date: 1 }];
  const dec = monthIncome([salary, prime], receipts, '2026-12');
  assert.equal(dec.received, 679895);
  assert.equal(dec.expected, 679895 + 767133);
  assert.equal(monthIncome([salary, prime], [], '2027-01').expected, 679895); // no prime in January
  const nov = new Date(2026, 10, 29, 12).getTime();
  const ps = incomeStatus(prime, [], nov);
  assert.equal(ps.dueThisMonth, false);
  assert.equal(ps.period, '2026-12');

  const dart = {
    id: 'd', name: 'Dart', contribution: 500000, everyMonths: 2, members: 10, payout: 4500000, received: true, payoutDate: null,
    firstDue: new Date(2026, 11, 30, 12).getTime(), paymentsAtSetup: 2, active: true, createdAt: 0,
  };
  let st = dartStatus(dart, []);
  assert.equal(st.left, 2);
  assert.equal(st.leftAmount, 1000000);
  assert.equal(new Date(st.endDate).getMonth(), 1); // Feb 2027
  const paid = [{ id: 'x', name: 'Dart', amount: 500000, category: 'debt', date: 2, tripId: null, billId: null, period: null, dartId: 'd', qty: null, note: null, createdAt: 2 }] as any;
  st = dartStatus(dart, paid);
  assert.equal(st.left, 1);
  assert.equal(new Date(st.nextDue!).getMonth(), 1); // next is Feb
  st = dartStatus(dart, [...paid, { ...paid[0], id: 'y' }]);
  assert.equal(st.done, true);
  assert.equal(st.nextDue, null);
  console.log('v1.3 schedules/income/dart OK');
}

// ---------- v1.4: recap, notes ----------
import { monthRecap } from '../src/lib/recap';
import { noteIsEmpty } from '../src/lib/noteTypes';
{
  const d = (day: number) => new Date(2026, 11, day, 12).getTime();
  const e = (id: string, amount: number, category: any, day: number, extra: any = {}) => ({ id, name: id, amount, category, date: d(day), tripId: null, billId: null, period: null, dartId: null, qty: null, note: null, createdAt: d(day), ...extra });
  const expenses: any[] = [e('souk1', 30000, 'food', 3, { tripId: 't1' }), e('souk2', 20000, 'food', 10, { tripId: 't2' }), e('taxi', 5000, 'transport', 4), e('dart', 500000, 'debt', 30, { dartId: 'd' }), e('srm', 25000, 'bills', 12, { billId: 'b', period: '2026-12' })];
  const incomes: any[] = [{ id: 's', name: 'Salary', amount: 679895, everyMonths: 1, day: 28, anchorMonth: null, active: true, createdAt: 0 }];
  const r = monthRecap('2026-12', { expenses, incomes, receipts: [] });
  assert.equal(r.spent, 580000);
  assert.equal(r.income, 679895);
  assert.equal(r.incomeIsEstimate, true);
  assert.equal(r.top[0].category, 'debt');
  assert.equal(r.souk, 50000);
  assert.equal(r.soukTrips, 2);
  assert.equal(r.billsPaid, 1);
  assert.equal(r.debtPaid, 500000);
  assert.equal(r.biggest!.id, 'dart');
  assert.equal(noteIsEmpty({ title: ' ', body: '', items: [{ id: '1', text: ' ', done: false }] }), true);
  assert.equal(noteIsEmpty({ title: '', body: '', items: [{ id: '1', text: 'bread', done: false }] }), false);
  console.log('v1.4 recap/notes OK');
}

// ---------- v1.5: account balances ----------
import { accountBalance, accountTxns } from '../src/lib/accounts';
import { regularStats } from '../src/lib/regulars';
{
  const T0 = new Date(2026, 10, 29, 20).getTime();
  const at = (h: number) => new Date(2026, 10, 30, h).getTime();
  const tgr = { id: 'tgr', name: 'TGR', kind: 'bank', color: '#000', opening: 808768, openingDate: T0, archived: false, createdAt: T0 } as any;
  const bmce = { id: 'bmce', name: 'BMCE', kind: 'bank', color: '#000', opening: 1957020, openingDate: T0, archived: false, createdAt: T0 } as any;
  const cash = { id: 'cash', name: 'Cash', kind: 'cash', color: '#000', opening: 0, openingDate: T0, archived: false, createdAt: T0 } as any;
  const data: any = {
    accounts: [tgr, bmce, cash],
    expenses: [
      { id: 'x1', name: 'Loan installment', amount: 269264, category: 'other', date: at(8), accountId: 'bmce' },
      { id: 'x2', name: 'Bread', amount: 1000, category: 'food', date: at(12), accountId: 'cash' },
      { id: 'old', name: 'Before opening', amount: 99999, category: 'food', date: T0 - 1000, accountId: 'tgr' }, // ignored
    ],
    receipts: [{ id: 'r1', incomeId: 's', period: '2026-11', amount: 679895, date: at(9), accountId: 'tgr' }],
    incomes: [{ id: 's', name: 'Salary' }],
    moves: [
      { id: 'm1', kind: 'transfer', fromId: 'tgr', toId: 'cash', amount: 10000, note: 'ATM', date: at(10), createdAt: at(10) }, // 100 DH withdrawal
      { id: 'm2', kind: 'transfer', fromId: 'tgr', toId: 'bmce', amount: 500000, note: null, date: at(11), createdAt: at(11) }, // 5,000 to BMCE
      { id: 'm3', kind: 'adjust', fromId: null, toId: 'cash', amount: -500, note: null, date: at(13), createdAt: at(13) },
    ],
    jarMoves: [{ id: 'j1', jarId: 'jar', amount: 20000, note: null, date: at(14), accountId: 'bmce' }],
    jars: [{ id: 'jar', name: 'Safety fund' }],
    entries: [{ id: 'l1', personId: 'p', kind: 'loan', direction: 'lent', amount: 30000, note: null, date: at(15), dueDate: null, loanId: null, createdAt: at(15), accountId: 'cash' }],
    people: [{ id: 'p', name: 'Ali' }],
  };
  // TGR: 8,087.68 + 6,798.95 salary − 100 ATM − 5,000 transfer = 9,786.63
  assert.equal(accountBalance(tgr, data), 808768 + 679895 - 10000 - 500000);
  // BMCE: 19,570.20 − 2,692.64 + 5,000 − 200 (jar) = 21,677.56
  assert.equal(accountBalance(bmce, data), 1957020 - 269264 + 500000 - 20000);
  // Cash: 0 + 100 − 10 bread − 5 adjust − 300 lent = −215
  assert.equal(accountBalance(cash, data), 10000 - 1000 - 500 - 30000);
  assert.equal(accountTxns(tgr, data).length, 3);
  console.log('v1.5 accounts OK');
}

// ---------- v1.7 regulars ----------
{

  const D = 24 * 3600 * 1000;
  const now = new Date(2026, 11, 10, 12).getTime();
  const pot: any = { id: 'bf', name: 'Office breakfast', amount: 10000, category: 'cafe', kind: 'pot', icon: 'cafe-outline', accountId: null, active: true, createdAt: 0 };
  const match: any = { ...pot, id: 'fm', name: 'Football', amount: 600, category: 'fun', kind: 'each' };
  const ex = (id: string, rid: string, amount: number, daysAgo: number): any => ({ id, name: '', amount, category: 'cafe', date: now - daysAgo * D, regularId: rid });
  const expenses = [ex('a', 'bf', 10000, 38), ex('b', 'bf', 10000, 20), ex('c', 'bf', 10000, 2), ex('m1', 'fm', 600, 1), ex('m2', 'fm', 600, 8), ex('m3', 'fm', 600, 15), ex('x', 'other', 999, 1)];
  const p = regularStats(pot, expenses, now);
  assert.equal(p.count, 3);
  assert.equal(p.avgGap, 18); // (38 − 2) / 2
  assert.equal(p.daysSince, 2);
  assert.equal(p.perDay, Math.round(10000 / 18));
  assert.equal(p.nextAround, now - 2 * D + 18 * D);
  const m = regularStats(match, expenses, now);
  assert.equal(m.monthCount, 2); // 9 Dec and 2 Dec — 25 Nov is last month
  assert.equal(m.monthTotal, 1200);
  assert.equal(m.nextAround, null);
  console.log('v1.7 regulars OK');
}

// ---------- v1.7.1 souk trip from a bank = ATM withdrawal ----------
{
  const T0 = new Date(2026, 11, 1).getTime();
  const tgr: any = { id: 'tgr', name: 'TGR', kind: 'bank', color: '#000', opening: 300000, openingDate: T0, archived: false, createdAt: T0 };
  const cash: any = { id: 'cash', name: 'Cash', kind: 'cash', color: '#000', opening: 0, openingDate: T0, archived: false, createdAt: T0 };
  const at = (h: number) => T0 + h * 3600000;
  const data: any = {
    accounts: [tgr, cash],
    // what startTrip(20000, 'tgr') records: a transfer TGR → Cash, and the trip runs on Cash
    moves: [{ id: 'trip:t1', kind: 'transfer', fromId: 'tgr', toId: 'cash', amount: 20000, note: 'Souk trip', date: at(1), createdAt: at(1) }],
    expenses: [
      { id: 'i1', name: 'Fromage', amount: 1200, category: 'food', date: at(2), tripId: 't1', accountId: 'cash' },
      { id: 'i2', name: 'Fruits', amount: 13200, category: 'food', date: at(2), tripId: 't1', accountId: 'cash' },
    ],
    receipts: [], incomes: [], jarMoves: [], jars: [], entries: [], people: [],
  };
  assert.equal(accountBalance(tgr, data), 300000 - 20000); // 200 DH left TGR at the start
  assert.equal(accountBalance(cash, data), 20000 - 14400); // 56 DH came back home in Cash
  console.log('v1.7.1 trip withdrawal OK');
}
