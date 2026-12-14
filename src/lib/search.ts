export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Trim, cap length. Returns "" when below the 2-char minimum. */
export function sanitizeQuery(raw: string | null | undefined): string {
  const q = (raw ?? "").trim().slice(0, 100);
  return q.length >= 2 ? q : "";
}
