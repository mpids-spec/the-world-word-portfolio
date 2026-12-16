import type { Currency } from "./types";

/** Pure price helpers, safe to use in client and server code. */

export interface Price {
  amount: number; // whole dollars
  currency: Currency;
}

/** Issue #N costs N US dollars, for everyone (the country no longer changes the price). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function getPrice(issueNumber: number, country?: string): Price {
  return {
    amount: issueNumber,
    currency: "USD",
  };
}

/** "$" for US dollars (the only currency now); "CA$" only for older words bought in CAD. */
export function currencySymbol(currency: Currency): string {
  return currency === "CAD" ? "CA$" : "$";
}

/** formatPrice({ amount: 57, currency: "USD" }) → "$57"; an older CAD word → "CA$57" */
export function formatPrice({ amount, currency }: Price): string {
  return `${currencySymbol(currency)}${amount.toLocaleString("en-US")}`;
}

/** Stripe wants the smallest currency unit (cents) for USD and CAD. */
export function toStripeAmount(amount: number): number {
  return amount * 100;
}
