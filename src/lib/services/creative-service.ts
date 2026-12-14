import { connectDB } from "@/lib/db";
import {
  Channel, ChatMessage, Notification, Prediction, PredictionBet, Raid, Subscription, User,
} from "@/lib/models";
import { SUB_TIER_PRICES_MINOR } from "@/lib/models";
import { badRequest, conflict, forbidden, notFound } from "@/lib/api-error";
import { emit, loadOwnChannel, requireChannelBySlug } from "@/lib/domain";

/* ---------- Hype train (creative) ---------- */

export function hypeLevelFromActivity(opts: { messagesLast2Min: number; subsLastHour: number; viewerCount: number }) {
  const score = opts.messagesLast2Min * 2 + opts.subsLastHour * 25 + Math.floor(opts.viewerCount / 50);
  const level = score >= 500 ? 5 : score >= 300 ? 4 : score >= 180 ? 3 : score >= 90 ? 2 : score >= 30 ? 1 : 0;
  const thresholds = [0, 30, 90, 180, 300, 500];
  const floor = thresholds[level];
  const ceil = level >= 5 ? 500 : thresholds[level + 1];
  const progress = level >= 5 ? 1 : Math.min(1, Math.max(0, (score - floor) / Math.max(1, ceil - floor)));
  return { level, score, progress: Math.round(progress * 100) / 100 };
}

export async function getHype(slug: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const now = Date.now();
  const [messagesLast2Min, subsLastHour] = await Promise.all([
    ChatMessage.countDocuments({ channelId: channel._id, createdAt: { $gte: new Date(now - 120_000) } }),
    Subscription.countDocuments({ channelId: channel._id, createdAt: { $gte: new Date(now - 3_600_000) } }),
  ]);
  const hype = hypeLevelFromActivity({ messagesLast2Min, subsLastHour, viewerCount: channel.viewerCount });
  return { ...hype, simulated: true as const, messagesLast2Min, subsLastHour };
}

/* ---------- Predictions (creative) ---------- */

export async function createPrediction(userId: string, slug: string, input: { question: string; options: string[] }) {
  const channel = await requireChannelBySlug(slug);
  if (String(channel.ownerId) !== userId) throw forbidden("Only the channel owner can create predictions.");
  await connectDB();
  const open = await Prediction.findOne({ channelId: channel._id, status: "open" }).select("_id").lean();
  if (open) throw conflict("A prediction is already open on this channel.");
  const prediction = await Prediction.create({
    channelId: channel._id,
    createdById: userId,
    question: input.question,
    options: input.options.map((label) => ({ label, totalPoints: 0 })),
    status: "open",
  });
  emit("prediction.created", "Prediction", String(prediction._id));
  return serializePrediction(prediction.toObject() as never);
}

function serializePrediction(p: Record<string, unknown>) {
  const { _id, __v, ...rest } = p as { _id: unknown; __v?: unknown } & Record<string, unknown>;
  void __v;
  return { ...rest, id: String(_id), channelId: String(p.channelId), createdById: String(p.createdById) };
}

export async function getActivePrediction(slug: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const prediction = await Prediction.findOne({ channelId: channel._id, status: { $in: ["open", "locked"] } })
    .sort({ createdAt: -1 })
    .lean();
  if (!prediction) return null;
  return serializePrediction(prediction as never);
}

export async function listPredictions(slug: string) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const docs = await Prediction.find({ channelId: channel._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(20)
    .lean();
  return docs.map((d) => serializePrediction(d as never));
}

export async function placeBet(userId: string, slug: string, input: { optionIndex: number; points: number }) {
  const channel = await requireChannelBySlug(slug);
  await connectDB();
  const prediction = await Prediction.findOne({ channelId: channel._id, status: "open" })
    .sort({ createdAt: -1 })
    .lean();
  if (!prediction) throw conflict("No open prediction on this channel.");
  const existing = await PredictionBet.findOne({ predictionId: prediction._id, userId }).select("_id").lean();
  if (existing) throw conflict("You have already placed a bet on this prediction.");
  const user = await User.findById(userId).select("points").lean();
  if (!user) throw notFound("User not found.");
  if (user.points < input.points) throw badRequest("Insufficient channel points.");
  await User.findByIdAndUpdate(userId, { $inc: { points: -input.points } });
  const bet = await PredictionBet.create({
    predictionId: prediction._id,
    userId,
    optionIndex: input.optionIndex,
    points: input.points,
  });
  await Prediction.findByIdAndUpdate(prediction._id, {
    $inc: { [`options.${input.optionIndex}.totalPoints`]: input.points },
  });
  emit("prediction.bet", "PredictionBet", String(bet._id));
  return { bet: { id: String(bet._id), optionIndex: bet.optionIndex, points: bet.points }, simulated: true as const };
}

export async function lockPrediction(userId: string, slug: string) {
  const channel = await requireChannelBySlug(slug);
  if (String(channel.ownerId) !== userId) throw forbidden("Only the channel owner can lock predictions.");
  await connectDB();
  const updated = await Prediction.findOneAndUpdate(
    { channelId: channel._id, status: "open" },
    { $set: { status: "locked" } },
    { new: true },
  ).lean();
  if (!updated) throw conflict("No open prediction to lock.");
  emit("prediction.locked", "Prediction", String(updated._id));
  return serializePrediction(updated as never);
}

export async function resolvePrediction(userId: string, slug: string, winningOptionIndex: number) {
  const channel = await requireChannelBySlug(slug);
  if (String(channel.ownerId) !== userId) throw forbidden("Only the channel owner can resolve predictions.");
  await connectDB();
  const prediction = await Prediction.findOne({ channelId: channel._id, status: { $in: ["open", "locked"] } })
    .sort({ createdAt: -1 })
    .lean();
  if (!prediction) throw conflict("No active prediction to resolve.");
  const bets = await PredictionBet.find({ predictionId: prediction._id }).lean();
  const totalPool = bets.reduce((sum, b) => sum + b.points, 0);
  const winningPool = bets.filter((b) => b.optionIndex === winningOptionIndex).reduce((sum, b) => sum + b.points, 0);
  const payouts = new Map<string, number>();
  if (winningPool > 0) {
    for (const bet of bets) {
      if (bet.optionIndex !== winningOptionIndex) continue;
      const payout = Math.floor((bet.points / winningPool) * totalPool);
      payouts.set(String(bet._id), payout);
      await PredictionBet.findByIdAndUpdate(bet._id, { $set: { payout } });
      await User.findByIdAndUpdate(bet.userId, { $inc: { points: payout } });
    }
  }
  const updated = await Prediction.findByIdAndUpdate(
    prediction._id,
    { $set: { status: "resolved", winningOptionIndex } },
    { new: true },
  ).lean();
  await Notification.create({
    userId: channel.ownerId,
    type: "prediction_resolved",
    title: "Prediction resolved (simulated)",
    body: `Winning option: ${prediction.options[winningOptionIndex]?.label ?? winningOptionIndex}`,
    channelSlug: channel.slug,
  });
  emit("prediction.resolved", "Prediction", String(prediction._id));
  return {
    prediction: serializePrediction(updated as never),
    totalPool,
    winningPool,
    winnersPaid: payouts.size,
    simulated: true as const,
  };
}

/* ---------- Raids (creative) ---------- */

export async function raidChannel(userId: string, slug: string, targetSlug: string) {
  const from = await requireChannelBySlug(slug);
  if (String(from.ownerId) !== userId) throw forbidden("Only the channel owner can raid.");
  if (from.slug === targetSlug.toLowerCase()) throw badRequest("You cannot raid your own channel.");
  const to = await requireChannelBySlug(targetSlug);
  if (!to.isLive) throw conflict("Target channel is not live (simulated).");
  await connectDB();
  const raid = await Raid.create({
    fromChannelId: from._id,
    toChannelId: to._id,
    viewerCount: from.viewerCount,
  });
  await Channel.findByIdAndUpdate(to._id, { $inc: { viewerCount: Math.max(1, Math.floor(from.viewerCount / 2)) } });
  await Notification.create({
    userId: to.ownerId,
    type: "raid",
    title: `Incoming raid from ${from.slug} (simulated)`,
    body: `${from.viewerCount} viewers raiding your channel.`,
    channelSlug: to.slug,
  });
  emit("channel.raided", "Raid", String(raid._id));
  return {
    raid: { id: String(raid._id), fromSlug: from.slug, toSlug: to.slug, viewerCount: raid.viewerCount },
    simulated: true as const,
  };
}

/* ---------- Payout estimator (creative) ---------- */

export function estimatePayout(subsByTier: Record<string, number>, followerCount: number) {
  const share = 0.95;
  const lines = (["tier1", "tier2", "tier3"] as const).map((tier) => {
    const count = subsByTier[tier] ?? 0;
    const priceMinor = SUB_TIER_PRICES_MINOR[tier];
    const grossMinor = count * priceMinor;
    const netMinor = Math.round(grossMinor * share);
    return { tier, count, priceMinor, grossMinor, netMinor };
  });
  const subsNetMinor = lines.reduce((s, l) => s + l.netMinor, 0);
  const followerBonusMinor = Math.floor(followerCount / 100) * 100;
  return {
    lines,
    subsNetMinor,
    followerBonusMinor,
    totalMinor: subsNetMinor + followerBonusMinor,
    simulated: true as const,
  };
}

export async function getDashboard(userId: string) {
  await connectDB();
  const channel = await loadOwnChannel(userId);
  const user = await User.findById(userId).select("points role").lean();
  if (!channel) {
    return { channel: null, payout: null, stats: null, points: user?.points ?? 0, role: user?.role ?? "viewer" };
  }
  const subs = await Subscription.find({ channelId: channel._id }).select("tier").lean();
  const byTier: Record<string, number> = { tier1: 0, tier2: 0, tier3: 0 };
  for (const s of subs) byTier[s.tier] = (byTier[s.tier] ?? 0) + 1;
  const payout = estimatePayout(byTier, channel.followerCount);
  return {
    channel: {
      id: String(channel._id),
      slug: channel.slug,
      title: channel.title,
      isLive: channel.isLive,
      viewerCount: channel.viewerCount,
      followerCount: channel.followerCount,
      subscriberCount: channel.subscriberCount,
      slowmodeSeconds: channel.slowmodeSeconds,
      subscriberOnlyChat: channel.subscriberOnlyChat,
      moderatorIds: channel.moderatorIds.map(String),
    },
    payout,
    stats: { subscribersByTier: byTier, totalSubscribers: subs.length },
    points: user?.points ?? 0,
    role: user?.role ?? "viewer",
  };
}
