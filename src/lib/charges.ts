/** A charge is flagged when it is more than this share above the expected amount. */
export const FLAG_THRESHOLD_PERCENT = 10;

const cents = (value: number) => Math.round(value * 100);

/** True when the charge is more than 10% above the expected amount (exactly 10% is not). */
export function isFlagged(amount: number, expected: number): boolean {
  return cents(amount) * 100 > cents(expected) * (100 + FLAG_THRESHOLD_PERCENT);
}

/** How far a charge is above the expected amount; percent is null when nothing was expected. */
export function overage(amount: number, expected: number) {
  const difference = (cents(amount) - cents(expected)) / 100;
  const percent = expected > 0 ? Math.round((difference / expected) * 100) : null;
  return { difference, percent };
}

/** $29 for whole amounts, $29.50 otherwise. */
export function formatMoney(value: number): string {
  const whole = cents(value) % 100 === 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function unexpectedChargeMessage(serviceName: string, amount: number, expected: number) {
  const { percent } = overage(amount, expected);
  if (percent === null) {
    return `Unexpected charge at ${serviceName} — ${formatMoney(amount)} charged, but you expected ${formatMoney(expected)}.`;
  }
  return `Unexpected charge at ${serviceName} — ${formatMoney(amount)} is ${percent}% above your ${formatMoney(expected)} expected amount.`;
}

export const CATEGORIES = [
  "Software",
  "Streaming",
  "Utilities",
  "Insurance",
  "Fitness",
  "Finance",
  "Other",
] as const;
