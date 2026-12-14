import type { Types } from "mongoose";

type DocLike = { toJSON?: () => unknown };

export function serialize(doc: DocLike): Record<string, unknown> {
  const raw = doc && typeof doc.toJSON === "function" ? doc.toJSON() : (doc as unknown);
  const value = JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  const id = value._id;
  delete value._id;
  delete value.__v;
  delete value.seedKey;
  value.id = String(id);
  return value;
}

export function serializeMany(docs: DocLike[]): Record<string, unknown>[] {
  return docs.map(serialize);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_PALETTE = [
  "#e11d48", "#ea580c", "#d97706", "#65a30d", "#059669", "#0d9488",
  "#0891b2", "#2563eb", "#7c3aed", "#c026d3", "#db2777", "#64748b",
] as const;

/** Deterministic avatar color from a username (stable across renders). */
export function avatarColorFor(username: string): string {
  let hash = 0;
  for (let i = 0; i < username.length; i++) hash = (hash * 31 + username.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export type PublicUserInput = {
  _id: Types.ObjectId | string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  role: string;
  points: number;
};

export function publicUser(user: PublicUserInput): Record<string, unknown> {
  return {
    id: String(user._id),
    username: user.username,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    bio: user.bio,
    role: user.role,
    points: user.points,
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
