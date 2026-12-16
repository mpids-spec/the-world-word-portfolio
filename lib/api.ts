import { z } from "zod";

export function jsonError(status: number, error: string, details?: unknown) {
  return Response.json({ error, ...(details ? { details } : {}) }, { status });
}

export const applicationIdSchema = z.object({ id: z.uuid() });

/** Parse a JSON body; returns null on malformed JSON. */
export async function readJson(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
