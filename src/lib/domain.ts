import type { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { Channel, User, type ChannelDoc, type UserDoc } from "@/lib/models";
import { notFound } from "@/lib/api-error";
import { publish } from "@/lib/events";

export type LeanUser = Omit<UserDoc, "_id"> & { _id: Types.ObjectId };
export type LeanChannel = Omit<ChannelDoc, "_id" | "ownerId" | "moderatorIds"> & {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  moderatorIds: Types.ObjectId[];
};

export async function loadUserById(userId: string): Promise<LeanUser | null> {
  await connectDB();
  return (await User.findById(userId)
    .select("-passwordHash")
    .lean()) as LeanUser | null;
}

export async function loadChannelBySlug(slug: string): Promise<LeanChannel | null> {
  await connectDB();
  return (await Channel.findOne({ slug: slug.toLowerCase() }).lean()) as LeanChannel | null;
}

export async function requireChannelBySlug(slug: string): Promise<LeanChannel> {
  const channel = await loadChannelBySlug(slug);
  if (!channel) throw notFound("Channel not found.");
  return channel;
}

export async function loadOwnChannel(userId: string): Promise<LeanChannel | null> {
  await connectDB();
  return (await Channel.findOne({ ownerId: userId }).lean()) as LeanChannel | null;
}

export function isChannelOwner(channel: LeanChannel, userId: string): boolean {
  return String(channel.ownerId) === userId;
}

export function isChannelModerator(channel: LeanChannel, userId: string): boolean {
  return channel.moderatorIds.some((id) => String(id) === userId);
}

export function canModerateChat(channel: LeanChannel, userId: string): boolean {
  return isChannelOwner(channel, userId) || isChannelModerator(channel, userId);
}

export function emit(type: string, entity: string, entityId: string, payload?: Record<string, unknown>) {
  publish({ type, entity, entityId, payload });
}
