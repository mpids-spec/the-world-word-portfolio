/**
 * The buyer's link: only the domain as text, through /go/N (which counts the
 * click and redirects), plus "· 312 clicks" when there are any.
 */
export function BuyerLink({
  issueId,
  domain,
  clicks,
  className = "",
  linkClassName = "",
}: {
  issueId: number;
  domain: string;
  clicks?: number;
  className?: string;
  linkClassName?: string;
}) {
  return (
    // The click count wraps to its own line rather than squeezing the domain.
    <span className={`flex min-w-0 max-w-full flex-wrap items-baseline gap-x-1.5 ${className}`}>
      <a
        href={`/go/${issueId}`}
        target="_blank"
        rel="nofollow ugc sponsored noopener"
        className={`min-w-0 max-w-full truncate text-ink underline decoration-marker decoration-[3px] underline-offset-4 hover:bg-marker-soft ${linkClassName}`}
      >
        {domain}
        <span aria-hidden="true"> ↗</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {!!clicks && (
        <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted">
          · {clicks.toLocaleString("en-US")} {clicks === 1 ? "click" : "clicks"}
        </span>
      )}
    </span>
  );
}
