export function clampLimit(raw: string | number | null | undefined, def = 20, max = 100): number {
  const n = typeof raw === "number" ? raw : raw == null ? NaN : Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(Math.max(Math.trunc(n), 1), max);
}

export function clampPage(raw: string | number | null | undefined): number {
  const n = typeof raw === "number" ? raw : raw == null ? NaN : Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(Math.trunc(n), 1), 10000);
}

export type CursorPayload = { createdAt: string; id: string };

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

/** Returns null for any tampered/malformed cursor (callers map to 400). */
export function decodeCursor(raw: string | null | undefined): CursorPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const { createdAt, id } = parsed as Record<string, unknown>;
    if (typeof createdAt !== "string" || typeof id !== "string") return null;
    if (Number.isNaN(Date.parse(createdAt))) return null;
    if (!/^[a-f\d]{24}$/i.test(id)) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

export function cursorFilter(cursor: CursorPayload | null) {
  if (!cursor) return {};
  const at = new Date(cursor.createdAt);
  return {
    $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: cursor.id } }],
  };
}
