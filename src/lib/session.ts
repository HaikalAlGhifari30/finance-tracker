import { cache } from "react";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

/**
 * Deduplicates `auth.api.getSession` per React server request so layout,
 * page, and server actions share one session lookup instead of repeating it.
 */
export const getCachedSession = cache(async () => {
  return auth.api.getSession({
    headers: await headers(),
  });
});
