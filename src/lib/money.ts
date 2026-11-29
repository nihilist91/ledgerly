export interface Currency {
  code: string;
  symbol: string;
  /** Put the symbol after the number ("1,250 MAD"). */
  suffix?: boolean;
  name: string;
}

export const CURRENCIES: Currency[] = [
  { code: 'MAD', symbol: 'DH', suffix: true, name: 'Moroccan Dirham' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'GBP', symbol: '£', name: 'British Pound' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'AED', symbol: 'AED', suffix: true, name: 'UAE Dirham' },
  { code: 'SAR', symbol: 'SAR', suffix: true, name: 'Saudi Riyal' },
  { code: 'DZD', symbol: 'DA', suffix: true, name: 'Algerian Dinar' },
  { code: 'TND', symbol: 'DT', suffix: true, name: 'Tunisian Dinar' },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound' },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen' },
  { code: 'CHF', symbol: 'CHF', suffix: true, name: 'Swiss Franc' },
];

export function currencyOf(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? { code, symbol: code, suffix: true, name: code };
}

export const toMinor = (major: number) => Math.round(major * 100);
export const fromMinor = (minor: number) => minor / 100;

function group(intPart: string) {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Formats integer minor units. Hermes-safe (no Intl dependency). */
export function formatMoney(
  minor: number,
  code: string,
  opts: { sign?: boolean; compact?: boolean; hideSymbol?: boolean } = {},
): string {
  const c = currencyOf(code);
  const negative = minor < 0;
  const abs = Math.abs(minor) / 100;
  let body: string;
  if (opts.compact && abs >= 10000) {
    const units: [number, string][] = [
      [1e9, 'B'],
      [1e6, 'M'],
      [1e3, 'K'],
    ];
    const [div, suf] = units.find(([d]) => abs >= d)!;
    body = (abs / div).toFixed(abs / div >= 100 ? 0 : 1).replace(/\.0$/, '') + suf;
  } else {
    const fixed = abs.toFixed(2);
    const [i, d] = fixed.split('.');
    body = group(i) + (d === '00' ? '' : '.' + d);
  }
  const withSymbol = opts.hideSymbol ? body : c.suffix ? `${body} ${c.symbol}` : `${c.symbol}${body}`;
  const sign = negative ? '−' : opts.sign && minor > 0 ? '+' : '';
  return sign + withSymbol;
}

/** Plain number for inputs/messages: 1250 -> "12.50", 1200 -> "12". */
export function plainAmount(minor: number): string {
  const s = (minor / 100).toFixed(2);
  return s.endsWith('.00') ? s.slice(0, -3) : s;
}
