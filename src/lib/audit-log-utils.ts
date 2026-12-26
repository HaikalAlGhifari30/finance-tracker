/**
 * Serializes audit metadata safely, returning null when empty or non-serializable.
 */
export function serializeAuditMetadata(
  metadata?: Record<string, unknown> | null
): string | null {
  if (!metadata || Object.keys(metadata).length === 0) return null;
  try {
    return JSON.stringify(metadata);
  } catch {
    return null;
  }
}

/**
 * Parses stored audit metadata JSON safely (client-safe, no DB dependency).
 */
export function parseAuditMetadata(
  raw?: string | null
): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
