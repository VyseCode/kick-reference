import { connectDB } from "@/lib/db";
import { Channel, ChatMessage, Subscription, User } from "@/lib/models";
import { badRequest, forbidden, notFound, rateLimited } from "@/lib/api-error";
import { canModerateChat, emit, requireChannelBySlug, type LeanChannel } from "@/lib/domain";
import { clampLimit, cursorFilter, decodeCursor } from "@/lib/pagination";
import { serialize } from "@/lib/serialize";
import type { Types } from "mongoose";

export const KNOWN_EMOTES = ["wave", "hype", "gg", "love", "fire", "clap", "wow", "pog"] as const;

export function parseEmotes(body: string): string[] {
  const found: string[] = [];
  for (const token of body.split(/\s+/)) {
    const m = /^:([a-z]+):$/.exec(token);
    if (m && (KNOWN_EMOTES as readonly string[]).includes(m[1])) found.push(m[1]);
  }
  return found;
}

export function computeBadges(opts: {
  isOwner: boolean;
  isModerator: boolean;
  subTier: string | null;
  founder: boolean;
}): string[] {
  const badges: string[] = [];
  if (opts.isOwner) badges.push("OWNER");
  if (opts.isModerator) badges.push("MOD");
  if (opts.subTier) badges.push(`SUB-${opts.subTier.replace("tier", "")}`);
  if (opts.founder) badges.push("FOUNDER");
  return badges;
}

type LeanChat = {
  _id: Types.ObjectId;
  channelId: Types.ObjectId;
  userId: Types.ObjectId;
  body: string;
  badges: string[];
  createdAt: Date;
};

async function hydrateChat(messages: LeanChat[]) {
  if (messages.length === 0) return [];
  await connectDB();
  const userIds = [...new Set(messages.map((m) => String(m.userId)))];
  const users = await User.find({ _id: { $in: userIds } })
    .select("username displayName avatarColor")
    .lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return messages.map((m) => {
    const author = byId.get(String(m.userId));
    return {
      ...serialize(m as never),
      author: author
        ? { id: String(author._id), username: author.username, displayName: author.displayName, avatarColor: author.avatarColor }
        : null,
      emotes: parseEmotes(m.body),
    };
  });
}

export async function listChatMessages(
  slug: string,
  opts: { cursor?: string | null; limit?: string | null; since?: string | null },
) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const limit = clampLimit(opts.limit, 50, 100);
  const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
  if (opts.cursor && !cursor) throw badRequest("Invalid cursor.");
  const filter: Record<string, unknown> = { channelId: channel._id, ...cursorFilter(cursor) };
  const messages = (await ChatMessage.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()) as unknown as LeanChat[];
  const hasMore = messages.length > limit;
  const page = hasMore ? messages.slice(0, limit) : messages;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last
    ? Buffer.from(JSON.stringify({ createdAt: new Date(last.createdAt).toISOString(), id: String(last._id) }), "utf8").toString("base64url")
    : null;
  const hydrated = await hydrateChat([...page].reverse());
  return { messages: hydrated, nextCursor, channel: { slug: channel.slug, slowmodeSeconds: channel.slowmodeSeconds, subscriberOnlyChat: channel.subscriberOnlyChat } };
}

export async function sendChatMessage(userId: string, slug: string, body: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const isOwner = String(channel.ownerId) === userId;
  const isMod = channel.moderatorIds.some((id) => String(id) === userId);
  let subTier: string | null = null;
  let founder = false;
  if (!isOwner) {
    const sub = await Subscription.findOne({ userId, channelId: channel._id }).select("tier founder").lean();
    subTier = sub?.tier ?? null;
    founder = sub?.founder ?? false;
    if (channel.subscriberOnlyChat && !subTier && !isMod) {
      throw forbidden("This chat is subscriber-only. Subscribe to join the conversation.");
    }
  }
  if (channel.slowmodeSeconds > 0 && !isOwner && !isMod) {
    const last = await ChatMessage.findOne({ channelId: channel._id, userId })
      .sort({ createdAt: -1 })
      .select("createdAt")
      .lean();
    if (last) {
      const elapsed = (Date.now() - new Date(last.createdAt).getTime()) / 1000;
      if (elapsed < channel.slowmodeSeconds) {
        throw rateLimited(`Slowmode is on — wait ${Math.ceil(channel.slowmodeSeconds - elapsed)}s before chatting again.`);
      }
    }
  }
  const badges = computeBadges({ isOwner, isModerator: isMod, subTier, founder });
  const message = await ChatMessage.create({ channelId: channel._id, userId, body, badges });
  emit("chat.message_created", "ChatMessage", String(message._id), { channelSlug: channel.slug });
  const [hydrated] = await hydrateChat([message.toObject() as unknown as LeanChat]);
  return hydrated;
}

export async function deleteChatMessage(userId: string, messageId: string) {
  await connectDB();
  const message = (await ChatMessage.findById(messageId).lean()) as unknown as LeanChat | null;
  if (!message) throw notFound("Message not found.");
  const channel = (await Channel.findById(message.channelId).lean()) as unknown as LeanChannel | null;
  if (!channel) throw notFound("Message not found.");
  const isAuthor = String(message.userId) === userId;
  if (!isAuthor && !canModerateChat(channel, userId)) {
    throw forbidden("Only the author or a moderator can delete this message.");
  }
  await ChatMessage.findByIdAndDelete(messageId);
  emit("chat.message_deleted", "ChatMessage", messageId);
  return { deleted: true };
}

/** Deterministic ambient chat simulation (seeded PRNG, no Math.random). */
export function ambientMessages(slug: string, count = 6, now = Date.now()) {
  let seed = 42;
  for (const ch of slug) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const lines = [
    "LETS GOOO :hype:",
    "that play was insane :fire:",
    "gg wp :clap:",
    "been here since the start :love:",
    "W in the chat :pog:",
    "this run is going perfectly",
    "clip it :wave:",
    "wow :wow: did not expect that",
    "great vibes tonight",
    "first time catching this live!",
  ];
  const names = ["nova_fan", "pixelpete", "quietquinn", "retro_rhea", "stream_sam", "lofi_lena"];
  const out: { id: string; authorName: string; body: string; badges: string[]; createdAt: string; simulated: true }[] = [];
  for (let i = 0; i < count; i++) {
    const name = names[Math.floor(rand() * names.length)];
    const body = lines[Math.floor(rand() * lines.length)];
    out.push({
      id: `ambient-${slug}-${i}`,
      authorName: name,
      body,
      badges: rand() > 0.7 ? ["SUB-1"] : [],
      createdAt: new Date(now - (count - i) * 9000).toISOString(),
      simulated: true,
    });
  }
  return out;
}
