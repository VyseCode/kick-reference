import { connectDB } from "@/lib/db";
import { Channel, Follow, Notification, Subscription, User } from "@/lib/models";
import { badRequest, conflict, forbidden, notFound } from "@/lib/api-error";
import { emit, loadChannelBySlug, loadOwnChannel, requireChannelBySlug, type LeanChannel } from "@/lib/domain";
import { clampLimit } from "@/lib/pagination";
import { escapeRegex } from "@/lib/search";
import { serialize } from "@/lib/serialize";
import type { Types } from "mongoose";

export type ChannelOwner = { _id: Types.ObjectId; username: string; displayName: string; avatarColor: string };

export async function hydrateChannels(channels: LeanChannel[]): Promise<Record<string, unknown>[]> {
  if (channels.length === 0) return [];
  await connectDB();
  const ownerIds = [...new Set(channels.map((c) => String(c.ownerId)))];
  const owners = (await User.find({ _id: { $in: ownerIds } })
    .select("username displayName avatarColor")
    .lean()) as ChannelOwner[];
  const byId = new Map(owners.map((o) => [String(o._id), o]));
  return channels.map((c) => {
    const owner = byId.get(String(c.ownerId));
    const { moderatorIds: _mods, seedKey: _seed, ...rest } = c as LeanChannel & { moderatorIds?: unknown; seedKey?: unknown };
    void _mods;
    void _seed;
    return {
      ...serialize(rest as never),
      owner: owner
        ? { id: String(owner._id), username: owner.username, displayName: owner.displayName, avatarColor: owner.avatarColor }
        : null,
    };
  });
}

export async function listLiveChannels(limitRaw?: string | null, categorySlug?: string | null) {
  await connectDB();
  const limit = clampLimit(limitRaw, 24, 100);
  const filter: Record<string, unknown> = { isLive: true };
  if (categorySlug) filter.categorySlug = categorySlug.toLowerCase();
  const channels = (await Channel.find(filter)
    .sort({ viewerCount: -1, _id: -1 })
    .limit(limit)
    .lean()) as LeanChannel[];
  return hydrateChannels(channels);
}

export async function listChannels(limitRaw?: string | null) {
  await connectDB();
  const limit = clampLimit(limitRaw, 24, 100);
  const channels = (await Channel.find({})
    .sort({ isLive: -1, viewerCount: -1, _id: -1 })
    .limit(limit)
    .lean()) as LeanChannel[];
  return hydrateChannels(channels);
}

export async function getChannelDetail(slug: string, viewerId: string | null) {
  const channel = await requireChannelBySlug(slug);
  const [hydrated] = await hydrateChannels([channel]);
  let isFollowing = false;
  let subscription: { tier: string; founder: boolean } | null = null;
  if (viewerId) {
    await connectDB();
    const [follow, sub] = await Promise.all([
      Follow.findOne({ userId: viewerId, channelId: channel._id }).select("_id").lean(),
      Subscription.findOne({ userId: viewerId, channelId: channel._id }).select("tier founder").lean(),
    ]);
    isFollowing = Boolean(follow);
    subscription = sub ? { tier: sub.tier, founder: sub.founder } : null;
  }
  return { ...hydrated, isFollowing, subscription, isOwner: viewerId ? String(channel.ownerId) === viewerId : false };
}

export async function createChannel(userId: string, input: {
  slug: string; title: string; description: string; categorySlug: string; gradient: string;
}) {
  await connectDB();
  const user = await User.findById(userId).select("role").lean();
  if (!user) throw notFound("User not found.");
  if (user.role !== "streamer") throw forbidden("Only streamer accounts can create a channel. Register as a streamer or switch role in settings demo.");
  const existing = await Channel.findOne({ ownerId: userId }).select("_id").lean();
  if (existing) throw conflict("You already have a channel.");
  const slugTaken = await Channel.findOne({ slug: input.slug }).select("_id").lean();
  if (slugTaken) throw conflict("That channel URL is already taken.");
  const channel = await Channel.create({ ownerId: userId, ...input });
  emit("channel.created", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([channel.toObject() as unknown as LeanChannel]);
  return hydrated;
}

export async function updateOwnChannel(userId: string, patch: Record<string, unknown>) {
  await connectDB();
  const updated = await Channel.findOneAndUpdate({ ownerId: userId }, { $set: patch }, { new: true, runValidators: true }).lean();
  if (!updated) throw notFound("Channel not found.");
  emit("channel.updated", "Channel", String(updated._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function goLive(userId: string, input: { title: string; categorySlug: string }) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  if (!channel) throw notFound("Channel not found.");
  if (channel.isLive) throw conflict("You are already live.");
  const updated = await Channel.findByIdAndUpdate(
    channel._id,
    { $set: { isLive: true, startedAt: new Date(), title: input.title, categorySlug: input.categorySlug, viewerCount: Math.max(channel.viewerCount, 12) } },
    { new: true },
  ).lean();
  // Notify followers (bounded batch).
  const follows = await Follow.find({ channelId: channel._id }).select("userId").limit(200).lean();
  if (follows.length > 0) {
    await Notification.insertMany(
      follows.map((f) => ({
        userId: f.userId,
        type: "go_live",
        title: `${channel.title} is live`,
        body: input.title,
        channelSlug: channel.slug,
      })),
    );
  }
  emit("channel.live", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function endStream(userId: string) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  if (!channel) throw notFound("Channel not found.");
  if (!channel.isLive) throw conflict("You are not live.");
  const updated = await Channel.findByIdAndUpdate(
    channel._id,
    { $set: { isLive: false, startedAt: null, viewerCount: 0 } },
    { new: true },
  ).lean();
  emit("channel.offline", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function setChatMode(userId: string, patch: { slowmodeSeconds?: number; subscriberOnlyChat?: boolean }) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  if (!channel) throw notFound("Channel not found.");
  const updated = await Channel.findByIdAndUpdate(channel._id, { $set: patch }, { new: true, runValidators: true }).lean();
  emit("channel.chat_mode", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function followChannel(userId: string, slug: string) {
  const channel = await requireChannelBySlug(slug);
  if (String(channel.ownerId) === userId) throw badRequest("You cannot follow your own channel.");
  await connectDB();
  const existing = await Follow.findOne({ userId, channelId: channel._id }).select("_id").lean();
  if (!existing) {
    await Follow.create({ userId, channelId: channel._id });
    await Channel.findByIdAndUpdate(channel._id, { $inc: { followerCount: 1 } });
    await Notification.create({
      userId: channel.ownerId,
      type: "new_follower",
      title: "New follower",
      body: "Someone followed your channel.",
      channelSlug: channel.slug,
    });
  }
  emit("channel.followed", "Channel", String(channel._id));
  return { following: true };
}

export async function unfollowChannel(userId: string, slug: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const deleted = await Follow.findOneAndDelete({ userId, channelId: channel._id });
  if (deleted) {
    await Channel.findByIdAndUpdate(channel._id, { $inc: { followerCount: -1 } });
  }
  emit("channel.unfollowed", "Channel", String(channel._id));
  return { following: false };
}

export async function listFollowing(userId: string) {
  await connectDB();
  const follows = await Follow.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
  if (follows.length === 0) return [];
  const channelIds = follows.map((f) => f.channelId);
  const channels = (await Channel.find({ _id: { $in: channelIds } }).lean()) as LeanChannel[];
  const byId = new Map(channels.map((c) => [String(c._id), c]));
  const ordered = channelIds.map((id) => byId.get(String(id))).filter(Boolean) as LeanChannel[];
  ordered.sort((a, b) => Number(b.isLive) - Number(a.isLive) || b.viewerCount - a.viewerCount);
  return hydrateChannels(ordered);
}

export async function searchChannelsAndCategories(q: string) {
  await connectDB();
  const pattern = new RegExp(escapeRegex(q), "i");
  const [channels, categories] = await Promise.all([
    Channel.find({ $or: [{ title: pattern }, { slug: pattern }] })
      .sort({ isLive: -1, viewerCount: -1 })
      .limit(20)
      .lean() as Promise<LeanChannel[]>,
    import("@/lib/models").then((m) =>
      m.Category.find({ name: pattern }).sort({ name: 1 }).limit(10).lean(),
    ),
  ]);
  return { channels: await hydrateChannels(channels), categories: categories.map((c) => serialize(c as never)) };
}

export async function addModerator(userId: string, username: string) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  if (!channel) throw notFound("Channel not found.");
  const target = await User.findOne({ username: username.toLowerCase() }).select("_id username").lean();
  if (!target) throw notFound("User not found.");
  if (String(target._id) === userId) throw badRequest("You cannot moderate your own channel.");
  if (channel.moderatorIds.some((id) => String(id) === String(target._id))) {
    throw conflict("That user is already a moderator.");
  }
  const updated = await Channel.findByIdAndUpdate(
    channel._id,
    { $addToSet: { moderatorIds: target._id } },
    { new: true },
  ).lean();
  emit("channel.moderator_added", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function removeModerator(userId: string, username: string) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  if (!channel) throw notFound("Channel not found.");
  const target = await User.findOne({ username: username.toLowerCase() }).select("_id").lean();
  if (!target) throw notFound("User not found.");
  const updated = await Channel.findByIdAndUpdate(
    channel._id,
    { $pull: { moderatorIds: target._id } },
    { new: true },
  ).lean();
  emit("channel.moderator_removed", "Channel", String(channel._id));
  const [hydrated] = await hydrateChannels([updated as unknown as LeanChannel]);
  return hydrated;
}

export async function getOwnChannel(userId: string) {
  const channel = await loadOwnChannel(userId);
  if (!channel) return null;
  const [hydrated] = await hydrateChannels([channel]);
  return hydrated;
}

export async function loadChannelOr404(slug: string) {
  return requireChannelBySlug(slug);
}

export async function findChannelBySlug(slug: string) {
  return loadChannelBySlug(slug);
}
