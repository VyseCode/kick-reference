import { connectDB } from "@/lib/db";
import { Channel, Notification, Subscription } from "@/lib/models";
import { SUB_TIER_PRICES_MINOR } from "@/lib/models";
import { badRequest } from "@/lib/api-error";
import { emit, requireChannelBySlug } from "@/lib/domain";

export async function subscribe(userId: string, slug: string, tier: "tier1" | "tier2" | "tier3") {
  const channel = await requireChannelBySlug(slug);
  if (String(channel.ownerId) === userId) throw badRequest("You cannot subscribe to your own channel.");
  await connectDB();
  const existing = await Subscription.findOne({ userId, channelId: channel._id }).lean() as {
    _id: unknown; tier: string; founder: boolean;
  } | null;
  if (existing) {
    if (existing.tier !== tier) {
      await Subscription.findByIdAndUpdate(existing._id, { $set: { tier } });
    }
    return { subscription: { tier, founder: existing.founder }, simulated: true as const };
  }
  const subCount = await Subscription.countDocuments({ channelId: channel._id });
  const founder = subCount < 10;
  const sub = await Subscription.create({ userId, channelId: channel._id, tier, founder });
  await Channel.findByIdAndUpdate(channel._id, { $inc: { subscriberCount: 1 } });
  await Notification.create({
    userId: channel.ownerId,
    type: "new_subscriber",
    title: "New subscriber (simulated)",
    body: `Someone subscribed at ${tier}.`,
    channelSlug: channel.slug,
  });
  emit("channel.subscribed", "Subscription", String(sub._id));
  return { subscription: { tier, founder }, simulated: true as const, priceMinor: SUB_TIER_PRICES_MINOR[tier] };
}

export async function unsubscribe(userId: string, slug: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const deleted = await Subscription.findOneAndDelete({ userId, channelId: channel._id });
  if (deleted) {
    await Channel.findByIdAndUpdate(channel._id, { $inc: { subscriberCount: -1 } });
  }
  emit("channel.unsubscribed", "Channel", String(channel._id));
  return { subscribed: false };
}

export async function listMySubscriptions(userId: string) {
  await connectDB();
  const subs = await Subscription.find({ userId }).sort({ createdAt: -1 }).limit(100).lean();
  return subs.map((s) => ({
    id: String(s._id),
    channelId: String(s.channelId),
    tier: s.tier,
    founder: s.founder,
    createdAt: s.createdAt,
  }));
}
