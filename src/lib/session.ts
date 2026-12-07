import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/**
 * Deduplicates `auth.api.getSession` per React server request so layout,
 * page, and server actions share one session lookup instead of repeating it.
 * Retries once on transient Neon HTTP fetch failures.
 */
export const getCachedSession = cache(async () => {
  const reqHeaders = await headers();
  try {
    return await auth.api.getSession({ headers: reqHeaders });
  } catch (err) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return await auth.api.getSession({ headers: reqHeaders });
  }
});
