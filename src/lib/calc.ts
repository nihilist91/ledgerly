/**
 * Tiny, safe arithmetic evaluator for the amount keypad (no eval()).
 * Supports + - × ÷ (or * /), parentheses, decimals, unary minus and a trailing percent ("200*15%").
 */

type Tok = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'lp' } | { t: 'rp' } | { t: 'pct' };

function tokenize(src: string): Tok[] | null {
  const s = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '.').replace(/\s+/g, '');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const raw = s.slice(i, j);
      if ((raw.match(/\./g) ?? []).length > 1) return null;
      const v = raw === '.' ? 0 : parseFloat(raw);
      if (Number.isNaN(v)) return null;
      out.push({ t: 'num', v });
      i = j;
    } else if ('+-*/'.includes(ch)) {
      out.push({ t: 'op', v: ch });
      i++;
    } else if (ch === '(') {
      out.push({ t: 'lp' });
      i++;
    } else if (ch === ')') {
      out.push({ t: 'rp' });
      i++;
    } else if (ch === '%') {
      out.push({ t: 'pct' });
      i++;
    } else return null;
  }
  return out;
}

class Parser {
  private i = 0;
  constructor(private toks: Tok[]) {}
  parse(): number | null {
    const v = this.expr();
    if (v === null || this.i !== this.toks.length) return null;
    return v;
  }
  private peek() {
    return this.toks[this.i];
  }
  private expr(): number | null {
    let left = this.term();
    while (left !== null) {
      const p = this.peek();
      if (p?.t === 'op' && (p.v === '+' || p.v === '-')) {
        this.i++;
        const right = this.term();
        if (right === null) return null;
        left = p.v === '+' ? left + right : left - right;
      } else break;
    }
    return left;
  }
  private term(): number | null {
    let left = this.factor();
    while (left !== null) {
      const p = this.peek();
      if (p?.t === 'op' && (p.v === '*' || p.v === '/')) {
        this.i++;
        const right = this.factor();
        if (right === null) return null;
        if (p.v === '/' && right === 0) return null;
        left = p.v === '*' ? left * right : left / right;
      } else break;
    }
    return left;
  }
  private factor(): number | null {
    const p = this.peek();
    if (!p) return null;
    let v: number | null;
    if (p.t === 'op' && p.v === '-') {
      this.i++;
      const f = this.factor();
      return f === null ? null : -f;
    }
    if (p.t === 'num') {
      this.i++;
      v = p.v;
    } else if (p.t === 'lp') {
      this.i++;
      v = this.expr();
      if (this.peek()?.t !== 'rp') return null;
      this.i++;
    } else return null;
    while (v !== null && this.peek()?.t === 'pct') {
      this.i++;
      v = v / 100;
    }
    return v;
  }
}

export function evaluate(expression: string): number | null {
  if (!expression.trim()) return null;
  const toks = tokenize(expression);
  if (!toks) return null;
  const v = new Parser(toks).parse();
  if (v === null || !Number.isFinite(v)) return null;
  return Math.round(v * 100) / 100;
}

/** Live preview: tolerant of a trailing operator / unclosed parens while typing. */
export function evaluateLive(expression: string): number | null {
  let e = expression.trim().replace(/[+\-×÷*/−.(]+$/, '');
  const open = (e.match(/\(/g) ?? []).length - (e.match(/\)/g) ?? []).length;
  if (open > 0) e += ')'.repeat(open);
  return evaluate(e);
}

export const hasOperator = (e: string) => /[+\-×÷*/−%()]/.test(e.replace(/^-/, ''));
