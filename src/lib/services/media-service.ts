import { connectDB } from "@/lib/db";
import { Clip, Notification, Vod } from "@/lib/models";
import { conflict } from "@/lib/api-error";
import { emit, requireChannelBySlug } from "@/lib/domain";
import { clampLimit } from "@/lib/pagination";
import { serialize } from "@/lib/serialize";

export async function listClips(slug: string, limitRaw?: string | null) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const limit = clampLimit(limitRaw, 24, 100);
  const clips = await Clip.find({ channelId: channel._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  return clips.map((c) => serialize(c as never));
}

export async function createClip(userId: string, slug: string, input: { title: string; durationSeconds: number }) {
  const channel = await requireChannelBySlug(slug);
  if (!channel.isLive) throw conflict("You can only clip a live stream (simulated).");
  await connectDB();
  const clip = await Clip.create({
    channelId: channel._id,
    createdById: userId,
    title: input.title,
    durationSeconds: input.durationSeconds,
    gradient: channel.gradient,
  });
  await Notification.create({
    userId: channel.ownerId,
    type: "clip_created",
    title: "New clip created",
    body: input.title,
    channelSlug: channel.slug,
  });
  emit("clip.created", "Clip", String(clip._id));
  return serialize(clip.toObject() as never);
}

export async function listVods(slug: string, limitRaw?: string | null) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const limit = clampLimit(limitRaw, 24, 100);
  const vods = await Vod.find({ channelId: channel._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  return vods.map((v) => serialize(v as never));
}
