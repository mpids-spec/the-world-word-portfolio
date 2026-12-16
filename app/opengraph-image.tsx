import { getHomeData } from "@/lib/issues";
import { OG_SIZE, renderWordImage } from "@/lib/og";
import { formatPrice } from "@/lib/price";

// Edge: faster cold starts, and avoids a Windows path bug in @vercel/og's Node build.
export const runtime = "edge";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "The one word on the whole internet right now";
export const dynamic = "force-dynamic";

/** Homepage preview: the current word. */
export default async function Image() {
  const { current, nextIssueNumber } = await getHomeData();
  return renderWordImage({
    word: current && !current.hidden ? current.word : null,
    issueNumber: current?.id ?? 1,
    priceLabel: current ? formatPrice({ amount: current.amount, currency: current.currency }) : "$1",
    signature: current && !current.hidden ? current.signature : null,
    footer: `next: #${nextIssueNumber} for $${nextIssueNumber}`,
    placeholder: current ? "removed" : "yours",
  });
}
