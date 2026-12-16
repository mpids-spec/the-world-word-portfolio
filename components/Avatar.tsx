/**
 * Buyer avatar: their logo/photo (served by /avatar/<issueId>) when there is
 * one, otherwise the letter circle. `version` cache-busts after a change.
 */
export function Avatar({
  issueId,
  name,
  version,
  size = 48,
  className = "",
  eager = false,
}: {
  issueId: number;
  name: string;
  version?: string | null;
  size?: number;
  className?: string;
  /** Above the fold (the word on top): load right away instead of lazily. */
  eager?: boolean;
}) {
  const box = { width: size, height: size };
  if (version) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/avatar/${issueId}?v=${encodeURIComponent(version)}`}
        alt=""
        width={size}
        height={size}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        style={box}
        className={`shrink-0 rounded-full border-2 border-ink bg-sheet object-cover ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={{ ...box, fontSize: Math.round(size * 0.38) }}
      className={`grid shrink-0 place-items-center rounded-full border-2 border-ink bg-marker-soft font-display font-black uppercase text-ink ${className}`}
    >
      {name.trim().slice(0, 1) || "?"}
    </span>
  );
}

/** The version string for an issue row (null = no image). */
export const avatarVersion = (i: { avatar_path?: string | null; avatar_updated_at?: string | null; published_at: string }) =>
  i.avatar_path ? i.avatar_updated_at ?? i.published_at : null;
