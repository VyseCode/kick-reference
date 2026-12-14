import { models, model, Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 24 },
    displayName: { type: String, required: true, trim: true, minlength: 1, maxlength: 40 },
    passwordHash: { type: String, required: true, select: false },
    avatarColor: { type: String, required: true, default: "#2563eb" },
    bio: { type: String, default: "", maxlength: 300 },
    role: { type: String, enum: ["viewer", "streamer"], default: "viewer" },
    points: { type: Number, default: 1000, min: 0 },
    notifyGoLive: { type: Boolean, default: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
userSchema.index({ username: 1 });

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    description: { type: String, default: "", maxlength: 200 },
    gradient: { type: String, default: "from-violet-600 to-fuchsia-500" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);

const channelSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 1000 },
    categorySlug: { type: String, default: "", trim: true },
    gradient: { type: String, default: "from-emerald-500 to-teal-400" },
    isLive: { type: Boolean, default: false },
    startedAt: { type: Date, default: null },
    viewerCount: { type: Number, default: 0, min: 0 },
    followerCount: { type: Number, default: 0, min: 0 },
    subscriberCount: { type: Number, default: 0, min: 0 },
    slowmodeSeconds: { type: Number, default: 0, min: 0, max: 120 },
    subscriberOnlyChat: { type: Boolean, default: false },
    moderatorIds: { type: [Schema.Types.ObjectId], default: [] },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
channelSchema.index({ isLive: 1, viewerCount: -1, _id: -1 });
channelSchema.index({ categorySlug: 1, isLive: 1, viewerCount: -1 });
channelSchema.index({ title: "text", slug: "text" });

const followSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
followSchema.index({ userId: 1, channelId: 1 }, { unique: true });
followSchema.index({ channelId: 1, _id: -1 });

const SUB_TIERS = ["tier1", "tier2", "tier3"] as const;
const subscriptionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    tier: { type: String, enum: SUB_TIERS, required: true },
    founder: { type: Boolean, default: false },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
subscriptionSchema.index({ userId: 1, channelId: 1 }, { unique: true });
subscriptionSchema.index({ channelId: 1, tier: 1 });

const chatMessageSchema = new Schema(
  {
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    badges: { type: [String], default: [] },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
chatMessageSchema.index({ channelId: 1, createdAt: -1, _id: -1 });

const clipSchema = new Schema(
  {
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    durationSeconds: { type: Number, default: 30, min: 5, max: 120 },
    viewCount: { type: Number, default: 0, min: 0 },
    gradient: { type: String, default: "from-sky-500 to-indigo-500" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
clipSchema.index({ channelId: 1, createdAt: -1, _id: -1 });

const vodSchema = new Schema(
  {
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    durationSeconds: { type: Number, default: 3600, min: 60 },
    viewCount: { type: Number, default: 0, min: 0 },
    gradient: { type: String, default: "from-amber-500 to-rose-500" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
vodSchema.index({ channelId: 1, createdAt: -1, _id: -1 });

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: ["go_live", "new_subscriber", "raid", "prediction_resolved", "new_follower", "clip_created"], required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, default: "", maxlength: 300 },
    channelSlug: { type: String, default: "" },
    read: { type: Boolean, default: false },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
notificationSchema.index({ userId: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ userId: 1, read: 1 });

const predictionSchema = new Schema(
  {
    channelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    createdById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    question: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    options: {
      type: [
        new Schema(
          {
            label: { type: String, required: true, trim: true, maxlength: 60 },
            totalPoints: { type: Number, default: 0, min: 0 },
          },
          { _id: false },
        ),
      ],
      required: true,
    },
    status: { type: String, enum: ["open", "locked", "resolved"], default: "open" },
    winningOptionIndex: { type: Number, default: null },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
predictionSchema.index({ channelId: 1, createdAt: -1, _id: -1 });

const predictionBetSchema = new Schema(
  {
    predictionId: { type: Schema.Types.ObjectId, ref: "Prediction", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    optionIndex: { type: Number, required: true, min: 0, max: 1 },
    points: { type: Number, required: true, min: 1 },
    payout: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
predictionBetSchema.index({ predictionId: 1, userId: 1 }, { unique: true });
predictionBetSchema.index({ userId: 1, createdAt: -1 });

const raidSchema = new Schema(
  {
    fromChannelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    toChannelId: { type: Schema.Types.ObjectId, ref: "Channel", required: true },
    viewerCount: { type: Number, default: 0, min: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true },
);
raidSchema.index({ fromChannelId: 1, createdAt: -1, _id: -1 });
raidSchema.index({ toChannelId: 1, createdAt: -1, _id: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type CategoryDoc = InferSchemaType<typeof categorySchema>;
export type ChannelDoc = InferSchemaType<typeof channelSchema>;
export type FollowDoc = InferSchemaType<typeof followSchema>;
export type SubscriptionDoc = InferSchemaType<typeof subscriptionSchema>;
export type ChatMessageDoc = InferSchemaType<typeof chatMessageSchema>;
export type ClipDoc = InferSchemaType<typeof clipSchema>;
export type VodDoc = InferSchemaType<typeof vodSchema>;
export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export type PredictionDoc = InferSchemaType<typeof predictionSchema>;
export type PredictionBetDoc = InferSchemaType<typeof predictionBetSchema>;
export type RaidDoc = InferSchemaType<typeof raidSchema>;

export const User = ((models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema)) as Model<UserDoc>;
export const Category = ((models.Category as Model<CategoryDoc>) ?? model<CategoryDoc>("Category", categorySchema)) as Model<CategoryDoc>;
export const Channel = ((models.Channel as Model<ChannelDoc>) ?? model<ChannelDoc>("Channel", channelSchema)) as Model<ChannelDoc>;
export const Follow = ((models.Follow as Model<FollowDoc>) ?? model<FollowDoc>("Follow", followSchema)) as Model<FollowDoc>;
export const Subscription = ((models.Subscription as Model<SubscriptionDoc>) ?? model<SubscriptionDoc>("Subscription", subscriptionSchema)) as Model<SubscriptionDoc>;
export const ChatMessage = ((models.ChatMessage as Model<ChatMessageDoc>) ?? model<ChatMessageDoc>("ChatMessage", chatMessageSchema)) as Model<ChatMessageDoc>;
export const Clip = ((models.Clip as Model<ClipDoc>) ?? model<ClipDoc>("Clip", clipSchema)) as Model<ClipDoc>;
export const Vod = ((models.Vod as Model<VodDoc>) ?? model<VodDoc>("Vod", vodSchema)) as Model<VodDoc>;
export const Notification = ((models.Notification as Model<NotificationDoc>) ?? model<NotificationDoc>("Notification", notificationSchema)) as Model<NotificationDoc>;
export const Prediction = ((models.Prediction as Model<PredictionDoc>) ?? model<PredictionDoc>("Prediction", predictionSchema)) as Model<PredictionDoc>;
export const PredictionBet = ((models.PredictionBet as Model<PredictionBetDoc>) ?? model<PredictionBetDoc>("PredictionBet", predictionBetSchema)) as Model<PredictionBetDoc>;
export const Raid = ((models.Raid as Model<RaidDoc>) ?? model<RaidDoc>("Raid", raidSchema)) as Model<RaidDoc>;

export const SUB_TIER_PRICES_MINOR: Record<string, number> = {
  tier1: 499,
  tier2: 999,
  tier3: 2499,
};
