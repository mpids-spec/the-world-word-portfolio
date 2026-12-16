"use client";

export const OPEN_PURCHASE_EVENT = "tww:open-purchase";
/** Fired by PurchaseFlow with detail = true while the purchase dialog is open. */
export const PURCHASE_STATE_EVENT = "tww:purchase-state";

const sizes = {
  default: "gap-2 px-6 py-3.5 text-base",
  compact: "gap-1.5 px-3.5 py-1.5 text-xs sm:px-4 sm:text-sm",
};

/** Primary black button. Opens the purchase dialog (components/PurchaseFlow). */
export function PutWordButton({
  priceLabel,
  className = "",
  size = "default",
  hero = false,
}: {
  priceLabel: string;
  className?: string;
  size?: keyof typeof sizes;
  /** The word card's own button: the homepage header pill hides while it is visible. */
  hero?: boolean;
}) {
  return (
    <button
      type="button"
      data-hero-buy={hero || undefined}
      onClick={() => window.dispatchEvent(new Event(OPEN_PURCHASE_EVENT))}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-full bg-ink font-display font-semibold text-paper transition hover:bg-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-marker active:scale-[0.98] ${sizes[size]} ${className}`}
    >
      Put your word
      <span aria-hidden="true" className="opacity-60">
        ·
      </span>
      <span className="tabular-nums">{priceLabel}</span>
    </button>
  );
}
