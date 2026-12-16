import { getIssue } from "@/lib/issues";
import { OG_SIZE, renderWordImage } from "@/lib/og";
import { renderReceiptImage } from "@/lib/og-receipt";
import { formatPrice } from "@/lib/price";
import { getReceiptData } from "@/lib/receipt";

// Edge: faster cold starts, and avoids a Windows path bug in @vercel/og's Node build.
export const runtime = "edge";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "A word from The World Word";

export default async function Image({ params }: { params: { number: string } }) {
  const n = /^\d{1,9}$/.test(params.number) ? Number(params.number) : 0;
  const data = n >= 1 ? await getIssue(n) : null;

  if (!data) {
    return renderWordImage({ word: null, issueNumber: n || 0, priceLabel: "", signature: null, footer: "one word for the whole internet" });
  }
  const { issue, replaced_at } = data;
  // A replaced word's preview is its till receipt; the word on top keeps the big-word image.
  if (replaced_at && !issue.hidden) {
    const receipt = await getReceiptData(issue.id).catch(() => null);
    if (receipt) return renderReceiptImage(receipt);
  }
  return renderWordImage({
    word: issue.hidden ? null : issue.word,
    issueNumber: issue.id,
    priceLabel: formatPrice({ amount: issue.amount, currency: issue.currency }),
    signature: issue.hidden ? null : issue.signature,
    footer: "one word for the whole internet",
  });
}
