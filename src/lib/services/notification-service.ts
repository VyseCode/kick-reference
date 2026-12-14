import { connectDB } from "@/lib/db";
import { Notification } from "@/lib/models";
import { badRequest, notFound } from "@/lib/api-error";
import { emit } from "@/lib/domain";
import { clampLimit, cursorFilter, decodeCursor, encodeCursor } from "@/lib/pagination";
import { serialize } from "@/lib/serialize";

export async function listNotifications(userId: string, opts: { cursor?: string | null; limit?: string | null }) {
  await connectDB();
  const limit = clampLimit(opts.limit, 30, 100);
  const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
  if (opts.cursor && !cursor) throw badRequest("Invalid cursor.");
  const filter = { userId, ...cursorFilter(cursor) };
  const docs = await Notification.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor({ createdAt: new Date(last.createdAt).toISOString(), id: String(last._id) }) : null;
  const unreadCount = await Notification.countDocuments({ userId, read: false });
  return { notifications: page.map((n) => serialize(n as never)), nextCursor, unreadCount };
}

export async function markNotificationsRead(userId: string, input: { ids?: string[]; all?: boolean }) {
  await connectDB();
  if (input.all) {
    const res = await Notification.updateMany({ userId, read: false }, { $set: { read: true } });
    emit("notification.read_all", "Notification", userId);
    return { updated: res.modifiedCount };
  }
  const res = await Notification.updateMany(
    { userId, _id: { $in: input.ids ?? [] } },
    { $set: { read: true } },
  );
  emit("notification.read", "Notification", userId);
  return { updated: res.modifiedCount };
}

export async function unreadCount(userId: string) {
  await connectDB();
  return Notification.countDocuments({ userId, read: false });
}

export async function getNotification(userId: string, id: string) {
  await connectDB();
  const doc = await Notification.findOne({ _id: id, userId }).lean();
  if (!doc) throw notFound("Notification not found.");
  return serialize(doc as never);
}
