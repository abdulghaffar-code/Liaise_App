/**
 * Money utilities — CRITICAL for financial correctness.
 *
 * All monetary amounts in this app are INTEGER MINOR UNITS (paisa):
 *   Rs 1250.50  =>  125050 paisa
 *
 * Binary floating point must never be used for stored money values.
 * These helpers are the ONLY place where rupee<->paisa conversion happens.
 * Screens and repositories operate on paisa integers exclusively.
 *
 * Quantities (weights) use a similar fixed-point scheme: 2 decimal places,
 * stored as integers (QUANTITY_SCALE). 2.5 kg => 250.
 */

export const CURRENCY_SYMBOL = 'Rs';
export const MINOR_UNIT_SCALE = 100; // 100 paisa = 1 rupee
export const QUANTITY_SCALE = 100; // quantity kept to 2 decimal places

/** Whole-rupee display string, e.g. 125050 -> "1,250.50". */
export function formatAmount(paisa: number): string {
  if (!Number.isSafeInteger(paisa)) {
    throw new Error(`formatAmount expected integer paisa, got: ${paisa}`);
  }
  const negative = paisa < 0;
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / MINOR_UNIT_SCALE);
  const remainderPaisa = abs % MINOR_UNIT_SCALE;
  const rupeeString = rupees.toLocaleString('en-US');
  const paisaString = remainderPaisa.toString().padStart(2, '0');
  return `${negative ? '-' : ''}${rupeeString}.${paisaString}`;
}

/** Display string with currency symbol, e.g. "Rs 1,250.50". */
export function formatCurrency(paisa: number): string {
  return `${CURRENCY_SYMBOL} ${formatAmount(paisa)}`;
}

/**
 * Parse a user-entered rupee string ("1250", "1250.5", "1,250.50") into
 * integer paisa. Returns null for empty/invalid input (callers decide
 * whether that is a validation error). Accepts comma thousand separators
 * and stray currency symbols. Enforces at most 2 decimal places.
 */
export function parseAmountToMinorUnits(input: string | number): number | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    // A JS number arrives only from code, not user text. Round to paisa.
    const rounded = Math.round(input * MINOR_UNIT_SCALE);
    return Number.isSafeInteger(rounded) ? rounded : null;
  }

  const cleaned = input
    .trim()
    .replace(/,/g, '')
    .replace(new RegExp(CURRENCY_SYMBOL, 'gi'), '')
    .replace(/\s+/g, '');
  if (cleaned === '' || cleaned === '-') return null;

  if (!/^-?\d*(\.\d*)?$/.test(cleaned)) return null;
  if (!/\d/.test(cleaned)) return null;

  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [wholePart = '0', decimalPart = ''] = unsigned.split('.');
  if (decimalPart.length > 2) return null; // paisa precision max

  const whole = wholePart === '' ? 0 : Number.parseInt(wholePart, 10);
  const decimalPaisa = Number.parseInt(decimalPart.padEnd(2, '0').slice(0, 2) || '0', 10);
  if (!Number.isFinite(whole) || Number.isNaN(whole)) return null;

  const paisa = whole * MINOR_UNIT_SCALE + decimalPaisa;
  const result = negative ? -paisa : paisa;
  return Number.isSafeInteger(result) ? result : null;
}

/**
 * Parse a user-entered quantity string ("10", "2.5", "2.50") into an
 * integer with QUANTITY_SCALE fixed-point (2.5 => 250). Returns null when
 * invalid. Max 2 decimal places, must be non-negative.
 */
export function parseQuantity(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '');
  if (cleaned === '' || cleaned === '-') return null;
  if (!/^\d*(\.\d*)?$/.test(cleaned) || !/\d/.test(cleaned)) return null;
  const [wholePart = '0', decimalPart = ''] = cleaned.split('.');
  if (decimalPart.length > 2) return null;
  const whole = wholePart === '' ? 0 : Number.parseInt(wholePart, 10);
  const fraction = Number.parseInt(decimalPart.padEnd(2, '0').slice(0, 2) || '0', 10);
  const fixed = whole * QUANTITY_SCALE + fraction;
  return Number.isSafeInteger(fixed) ? fixed : null;
}

/** Render fixed-point quantity integer (250) as display string ("2.50"). */
export function formatQuantity(quantityFixed: number): string {
  if (!Number.isSafeInteger(quantityFixed)) {
    throw new Error(`formatQuantity expected integer, got: ${quantityFixed}`);
  }
  const whole = Math.floor(quantityFixed / QUANTITY_SCALE);
  const fraction = quantityFixed % QUANTITY_SCALE;
  if (fraction === 0) return whole.toString();
  // 250 -> '50' -> strip trailing zero -> '5' => '2.5'; 225 => '2.25'
  const fractionString = fraction.toString().padStart(2, '0').replace(/0$/, '');
  return `${whole}.${fractionString}`;
}

/** Money addition — integers only. */
export function addMoney(a: number, b: number): number {
  return a + b;
}

/** Money subtraction — integers only. */
export function subtractMoney(a: number, b: number): number {
  return a - b;
}

/**
 * rate (paisa) × quantity (fixed-point) => total (paisa).
 * Uses BigInt for the intermediate product and rounds to the nearest paisa,
 * matching Math.round's tie-toward-positive-infinity behavior. Reject totals
 * that cannot be represented safely in the application's number-based API.
 */
export function multiplyRateQuantity(rate: number, quantityFixed: number): number {
  if (!Number.isSafeInteger(rate) || !Number.isSafeInteger(quantityFixed)) {
    throw new Error('multiplyRateQuantity requires safe integers');
  }
  // Keep the intermediate product exact even when it exceeds Number's range.
  const product = BigInt(rate) * BigInt(quantityFixed);
  const scale = BigInt(QUANTITY_SCALE);
  const rounded = product >= BigInt(0)
    ? (product + scale / BigInt(2)) / scale
    : -((-product + scale / BigInt(2) - BigInt(1)) / scale);
  const total = Number(rounded);
  if (!Number.isSafeInteger(total)) throw new Error('Entry total is too large');
  return total;
}

/** Format a paisa amount and show "(credit)" suffix when negative. */
export function formatBalance(paisa: number): string {
  if (paisa < 0) {
    return `${formatCurrency(Math.abs(paisa))} (credit)`;
  }
  return formatCurrency(paisa);
}

/** Sum a list of paisa integers. */
export function sumMoney(values: readonly number[]): number {
  return values.reduce((acc, v) => acc + v, 0);
}
