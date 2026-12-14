export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  role: "viewer" | "streamer";
  points: number;
};

export type ChannelOwner = { id: string; username: string; displayName: string; avatarColor: string } | null;

export type Channel = {
  id: string;
  slug: string;
  title: string;
  description: string;
  categorySlug: string;
  gradient: string;
  isLive: boolean;
  startedAt: string | null;
  viewerCount: number;
  followerCount: number;
  subscriberCount: number;
  slowmodeSeconds: number;
  subscriberOnlyChat: boolean;
  owner: ChannelOwner;
  isFollowing?: boolean;
  subscription?: { tier: string; founder: boolean } | null;
  isOwner?: boolean;
  createdAt?: string;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string;
  gradient: string;
  liveChannelCount?: number;
  liveViewerCount?: number;
};

export type ChatAuthor = { id: string; username: string; displayName: string; avatarColor: string } | null;

export type ChatMessageItem = {
  id: string;
  body: string;
  badges: string[];
  emotes?: string[];
  author: ChatAuthor;
  authorName?: string;
  simulated?: boolean;
  createdAt: string;
};

export type ClipItem = {
  id: string;
  title: string;
  durationSeconds: number;
  viewCount: number;
  gradient: string;
  createdAt: string;
};

export type VodItem = ClipItem;

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string;
  channelSlug: string;
  read: boolean;
  createdAt: string;
};

export type PredictionOption = { label: string; totalPoints: number };
export type Prediction = {
  id: string;
  question: string;
  options: PredictionOption[];
  status: "open" | "locked" | "resolved";
  winningOptionIndex: number | null;
  createdAt: string;
};

export type Hype = {
  level: number;
  score: number;
  progress: number;
  simulated: boolean;
  messagesLast2Min: number;
  subsLastHour: number;
};

export type DashboardData = {
  channel: {
    id: string;
    slug: string;
    title: string;
    isLive: boolean;
    viewerCount: number;
    followerCount: number;
    subscriberCount: number;
    slowmodeSeconds: number;
    subscriberOnlyChat: boolean;
    moderatorIds: string[];
  } | null;
  payout: {
    lines: { tier: string; count: number; priceMinor: number; grossMinor: number; netMinor: number }[];
    subsNetMinor: number;
    followerBonusMinor: number;
    totalMinor: number;
    simulated: boolean;
  } | null;
  stats: { subscribersByTier: Record<string, number>; totalSubscribers: number } | null;
  points: number;
  role: string;
};
