/** The one address for questions, moderation reports and privacy requests. */
export const CONTACT_EMAIL = "hello@theworldword.com";

/**
 * Public facts used on the legal pages. Set these in Vercel → Environment
 * Variables before launch (they are public, so NEXT_PUBLIC_ is fine).
 */
export const SITE = {
  name: "The World Word",
  /** Legal name of whoever runs the site (person or company). */
  operator: process.env.NEXT_PUBLIC_OPERATOR_NAME || "The World Word",
  /** Where people send questions, moderation reports and privacy requests. */
  contactEmail: CONTACT_EMAIL,
  /** Province whose laws govern the Terms, e.g. "Ontario". Falls back to "Canada". */
  province: process.env.NEXT_PUBLIC_LEGAL_PROVINCE || "",
  /** Date the current legal pages took effect. Update when you change them. */
  legalUpdated: "November 28, 2026",
};

export function governingLaw(): string {
  return SITE.province
    ? `the laws of the Province of ${SITE.province} and the federal laws of Canada applicable there`
    : "the laws of Canada and of the province in which the operator resides";
}
