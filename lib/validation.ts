import { z } from "zod";

/** Mirrors the CHECK constraints in supabase/migrations/*_init.sql. */
export const WORD_REGEX = /^[A-Za-z]{2,24}$/;

export const wordSchema = z
  .string()
  .trim()
  .regex(WORD_REGEX, "Word must be 2–24 English letters, with no spaces, digits or symbols.");

export const signatureSchema = z
  .string()
  .trim()
  .min(1, "Signature is required.")
  .max(40, "Signature must be 40 characters or fewer.");

export const linkSchema = z
  .string()
  .trim()
  .max(2048, "Link is too long.")
  .url("Link must be a valid URL.")
  .refine((v) => v.toLowerCase().startsWith("https://"), "Link must start with https://")
  .nullable()
  .optional()
  .transform((v) => v || null);

export const currencySchema = z.enum(["USD", "CAD"]);

export const applicationInputSchema = z.object({
  word: wordSchema,
  signature: signatureSchema,
  link: z.preprocess((v) => (v === "" ? null : v), linkSchema),
});

export type ApplicationInput = z.infer<typeof applicationInputSchema>;
