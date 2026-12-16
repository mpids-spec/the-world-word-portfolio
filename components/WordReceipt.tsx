/**
 * A replaced word's result as a till receipt: the word is the item, its
 * numbers are the lines, and the internet is the cashier. Real text (not an
 * image), so screen readers and search read it; the barcode is decoration.
 */
import { formatPrice } from "@/lib/price";
import { formatHours } from "@/lib/duration";
import type { ReceiptData } from "@/lib/receipt";

export type { ReceiptData };


const pad = (n: number) => String(n).padStart(2, "0");
function day(d: Date) {
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

/** Decorative barcode: bar widths from the receipt's own text, so each word has its own. */
function Barcode({ seed }: { seed: string }) {
  let h = 2166136261;
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; x < 232; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i % seed.length), 16777619) >>> 0;
    const w = 1 + (h % 4);
    const gap = 1 + ((h >> 3) % 3);
    bars.push({ x, w });
    x += w + gap;
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 232 46" className="mx-auto h-11 w-[232px] max-w-full" preserveAspectRatio="none">
      {bars.map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.w} height={46} fill="#161512" />
      ))}
    </svg>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline gap-2 ${strong ? "font-bold text-ink" : ""}`}>
      <dt className="shrink-0">{label}</dt>
      <span aria-hidden="true" className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-ink/30" />
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  );
}

const Rule = () => <hr aria-hidden="true" className="my-3 border-0 border-t border-dashed border-ink/40" />;

export function WordReceipt({ r, actions }: { r: ReceiptData; actions?: React.ReactNode }) {
  const pub = new Date(r.publishedAt);
  const rep = new Date(r.replacedAt);
  const sameDay = day(pub) === day(rep);
  const paid = formatPrice({ amount: r.amount, currency: r.currency });
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

  return (
    <section aria-label={`Receipt for word #${r.number}`} className="mt-8">
      {/* Phones (< 480px): as wide as the screen minus 16px each side (cancels the card padding). */}
      <div className="receipt-wrap mx-auto w-full max-w-[400px] max-[479px]:-mx-5 max-[479px]:w-auto max-[479px]:max-w-none">
      <div className="receipt relative px-5 py-8 font-mono text-[13px] uppercase leading-relaxed text-ink/80 min-[480px]:px-7">
        {/* Header */}
        <div className="text-center">
          <p className="inline-flex items-baseline font-display text-xl font-black normal-case tracking-tight text-ink">
            <span>the world</span>
            <svg aria-hidden="true" viewBox="0 0 20 22" className="mx-[0.06em] h-[0.95em] w-[0.86em] translate-y-[0.3em] self-baseline">
              <path d="M2 20 L10 3 L18 20" fill="none" stroke="#161512" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M2 20 L10 3 L18 20" fill="none" stroke="#FFD60A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>word</span>
          </p>
          <p className="text-[11px] normal-case">one word for the whole internet</p>
          <p className="text-[11px] normal-case">theworldword.com</p>
        </div>
        <Rule />
        <dl className="space-y-0.5">
          <Line label="Receipt" value={`#${String(r.number).padStart(6, "0")}`} />
          <Line label="Date" value={sameDay ? day(pub) : `${day(pub)} → ${day(rep)}`} />
          <Line label="On top for" value={formatHours(r.onTopMs)} strong />
          <Line label="Cashier" value="the internet" />
        </dl>
        <Rule />

        {/* The item */}
        <div className="flex items-baseline justify-between gap-3">
          <span className="shrink-0">1 ×</span>
          <span className="min-w-0 flex-1 truncate font-display text-2xl font-black normal-case tracking-tight text-ink" title={r.word}>
            {r.word}
          </span>
          <span className="shrink-0 font-bold text-ink tabular-nums">{paid}</span>
        </div>
        <p className="mt-1 truncate normal-case" title={r.signature}>
          signed: {r.signature}
        </p>
        {r.domain && <p className="truncate normal-case">link: {r.domain}</p>}
        <Rule />

        {/* What it got */}
        <dl className="space-y-0.5">
          <Line label="Seen by" value={plural(r.views, "person", "people")} />
          {/* Rows that would read 0 are left out (time on top and views always show). */}
          {r.clicks > 0 && <Line label="Link clicks" value={r.clicks.toLocaleString("en-US")} />}
          {r.likes > 0 && <Line label="Likes" value={r.likes.toLocaleString("en-US")} />}
          {r.messages > 0 && <Line label="Messages" value={r.messages.toLocaleString("en-US")} />}
        </dl>
        <Rule />
        <dl className="space-y-0.5">
          <Line label="Total paid" value={paid} strong />
        </dl>
        {r.next && (
          <>
            <Rule />
            <dl>
              <Line
                label={`Replaced by #${r.next.number}`}
                value={`${r.next.word ? `"${r.next.word}" ` : ""}${formatPrice({ amount: r.next.amount, currency: r.next.currency })}`}
              />
            </dl>
          </>
        )}
        <Rule />

        {/* Footer */}
        <div className="relative mt-4 text-center">
          <Barcode seed={`${r.number}-${r.word}`} />
          <p className="mt-1 text-[11px] tracking-[0.2em]">
            {String(r.number).padStart(7, "0")}-{r.word.toUpperCase().slice(0, 12)}
          </p>
          <p className="mt-3 font-bold text-ink">Thank you for shopping</p>
          <p className="font-bold text-ink">at the internet</p>

          {/* The stamp: in the corner; the longer record stamp gets its own line so it never covers the text. */}
          {r.topOfAllTime ? (
            <span
              aria-label="Paid in full, number one of all time"
              className="receipt-stamp pointer-events-none mt-4 inline-block rounded-md border-[3px] px-2.5 py-1 font-display text-sm font-black tracking-wider"
            >
              PAID IN FULL · #1 ALL TIME
            </span>
          ) : (
            <span
              aria-label="Replaced"
              className="receipt-stamp pointer-events-none absolute -bottom-2 -right-4 rounded-md border-[3px] px-2.5 py-1 font-display text-sm font-black tracking-wider"
            >
              REPLACED
            </span>
          )}
        </div>
      </div>

      </div>
      {/* One row, one height: share (a bit wider) and discuss, as wide as the receipt on phones. */}
      {actions && (
        <div className="mx-auto mt-6 flex w-full max-w-[400px] items-stretch gap-3 max-[479px]:-mx-5 max-[479px]:w-auto max-[479px]:max-w-none [&>*:first-child]:flex-[1.3] [&>*]:flex-1">
          {actions}
        </div>
      )}
    </section>
  );
}
