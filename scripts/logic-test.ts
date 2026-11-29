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
