import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import {
  Category, Channel, ChatMessage, Clip, Follow, Notification, Prediction, PredictionBet, Raid, Subscription, User, Vod,
} from "../src/lib/models";
import { avatarColorFor } from "../src/lib/serialize";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

type StreamerSeed = {
  username: string;
  displayName: string;
  slug: string;
  title: string;
  categorySlug: string;
  gradient: string;
  live: boolean;
  viewers: number;
  followers: number;
  bio: string;
};

const STREAMERS: StreamerSeed[] = [
  { username: "nova_plays", displayName: "Nova Plays", slug: "nova-plays", title: "Chill variety night — come hang out!", categorySlug: "just-chatting", gradient: "from-violet-600 to-fuchsia-500", live: true, viewers: 4820, followers: 128400, bio: "Variety streamer. Cozy chats, community games, and zero drama. New streams Tue/Thu/Sat." },
  { username: "pixelpete", displayName: "Pixel Pete", slug: "pixel-pete", title: "RANKED GRIND TO DIAMOND — day 12", categorySlug: "gaming", gradient: "from-sky-500 to-indigo-500", live: true, viewers: 3915, followers: 96200, bio: "Competitive FPS main. Ranked grind every evening, VOD reviews on Sundays." },
  { username: "retro_rhea", displayName: "Retro Rhea", slug: "retro-rhea", title: "Speedrunning the classics — PB attempts!", categorySlug: "gaming", gradient: "from-amber-500 to-rose-500", live: true, viewers: 2740, followers: 71300, bio: "Retro speedrunner. Any% runs, randomizers, and chat-chosen challenges." },
  { username: "coach_carter", displayName: "Coach Carter", slug: "coach-carter", title: "Pro league watch party + breakdowns", categorySlug: "sports", gradient: "from-emerald-500 to-teal-400", live: true, viewers: 1980, followers: 54800, bio: "Former analyst. Watch parties, tactical breakdowns, and hot takes." },
  { username: "lofi_lena", displayName: "Lofi Lena", slug: "lofi-lena", title: "lofi beats + study with me (rain sounds)", categorySlug: "music", gradient: "from-pink-500 to-purple-600", live: true, viewers: 1650, followers: 88400, bio: "Producer streaming beat-making sessions and study rooms." },
  { username: "chef_milo", displayName: "Chef Milo", slug: "chef-milo", title: "Cooking chat's requests — pasta night!", categorySlug: "cooking", gradient: "from-orange-500 to-red-500", live: true, viewers: 1320, followers: 42900, bio: "Home chef taking live recipe requests. Chaos encouraged." },
  { username: "quietquinn", displayName: "Quiet Quinn", slug: "quiet-quinn", title: "Indie horror marathon — lights off", categorySlug: "gaming", gradient: "from-slate-700 to-zinc-900", live: true, viewers: 980, followers: 31700, bio: "Horror and indie gems. Headphones recommended, jump scares guaranteed." },
  { username: "stream_sam", displayName: "Stream Sam", slug: "stream-sam", title: "Building a city from scratch — episode 9", categorySlug: "simulation", gradient: "from-cyan-500 to-blue-600", live: true, viewers: 860, followers: 26400, bio: "Simulation and strategy builder. Long-form series, chat votes on every decision." },
  { username: "aria_art", displayName: "Aria Art", slug: "aria-art", title: "Digital painting commissions — open slots!", categorySlug: "creative", gradient: "from-fuchsia-500 to-pink-500", live: true, viewers: 740, followers: 39100, bio: "Illustrator. Live commissions, art tutorials, and community collabs." },
  { username: "marco_moves", displayName: "Marco Moves", slug: "marco-moves", title: "IRL city walk + street food tour", categorySlug: "irl", gradient: "from-lime-500 to-emerald-600", live: true, viewers: 620, followers: 19800, bio: "Travel and IRL walks. Street food, hidden alleys, local stories." },
  { username: "dev_dana", displayName: "Dev Dana", slug: "dev-dana", title: "Building a game in public — devlog #14", categorySlug: "creative", gradient: "from-indigo-500 to-violet-600", live: true, viewers: 540, followers: 22300, bio: "Indie dev building in public. Code, art, and honest devlogs." },
  { username: "sports_sasha", displayName: "Sports Sasha", slug: "sports-sasha", title: "Matchday predictions + live reactions", categorySlug: "sports", gradient: "from-red-500 to-orange-500", live: true, viewers: 410, followers: 15700, bio: "Live match reactions and prediction nights with chat." },
  { username: "bookish_ben", displayName: "Bookish Ben", slug: "bookish-ben", title: "Reading your recommendations — chapter club", categorySlug: "just-chatting", gradient: "from-teal-500 to-cyan-600", live: false, viewers: 0, followers: 11200, bio: "Book club host. Weekly reads chosen by chat." },
  { username: "garden_gwen", displayName: "Garden Gwen", slug: "garden-gwen", title: "Spring planting + greenhouse tour", categorySlug: "irl", gradient: "from-green-500 to-lime-500", live: false, viewers: 0, followers: 9800, bio: "Gardener and beekeeper. Seasonal projects and Q&A." },
  { username: "chess_chloe", displayName: "Chess Chloe", slug: "chess-chloe", title: "Blitz arena vs viewers — bring it!", categorySlug: "gaming", gradient: "from-zinc-600 to-neutral-800", live: false, viewers: 0, followers: 27600, bio: "Chess streamer. Blitz arenas, puzzles, and viewer games." },
  { username: "film_fred", displayName: "Film Fred", slug: "film-fred", title: "Classic cinema deep dives", categorySlug: "just-chatting", gradient: "from-purple-600 to-indigo-700", live: false, viewers: 0, followers: 13400, bio: "Film essays and watch-alongs (commentary only)." },
  { username: "yoga_yara", displayName: "Yoga Yara", slug: "yoga-yara", title: "Sunrise flow — all levels welcome", categorySlug: "fitness", gradient: "from-rose-400 to-orange-400", live: false, viewers: 0, followers: 8600, bio: "Morning yoga and mobility. Gentle, all-levels sessions." },
  { username: "crypto_kai", displayName: "Crypto Kai", slug: "crypto-kai", title: "Market morning briefing (education only)", categorySlug: "finance", gradient: "from-yellow-500 to-amber-600", live: false, viewers: 0, followers: 31200, bio: "Markets education stream. Not financial advice — ever." },
];

const VIEWERS = [
  "nova_fan", "quietquinn_fan", "pixelpete_fan", "retro_rhea_fan", "sam_watcher", "lena_listener",
  "milo_muncher", "aria_admirer", "marco_follower", "dana_devotee", "sasha_supporter", "ben_reader",
  "gwen_gardener", "chloe_challenger", "fred_filmbuff", "yara_yogi", "kai_kobserver", "coach_fan",
];

const CATEGORIES = [
  { slug: "just-chatting", name: "Just Chatting", description: "Talk shows, reactions, and hanging out with chat.", gradient: "from-violet-600 to-purple-500" },
  { slug: "gaming", name: "Gaming", description: "Ranked grinds, speedruns, indie gems, and viewer games.", gradient: "from-sky-600 to-blue-500" },
  { slug: "sports", name: "Sports", description: "Watch parties, breakdowns, and matchday reactions.", gradient: "from-emerald-600 to-green-500" },
  { slug: "music", name: "Music", description: "Live production, performances, and listening sessions.", gradient: "from-pink-600 to-rose-500" },
  { slug: "cooking", name: "Cooking", description: "Live recipes, requests, and kitchen chaos.", gradient: "from-orange-600 to-amber-500" },
  { slug: "creative", name: "Creative", description: "Art, devlogs, and building things in public.", gradient: "from-fuchsia-600 to-pink-500" },
  { slug: "irl", name: "IRL", description: "Walks, tours, and real-life adventures.", gradient: "from-lime-600 to-emerald-500" },
  { slug: "simulation", name: "Simulation", description: "City builders, strategy, and long-form series.", gradient: "from-cyan-600 to-sky-500" },
  { slug: "fitness", name: "Fitness", description: "Workouts, yoga, and movement sessions.", gradient: "from-rose-500 to-orange-400" },
  { slug: "finance", name: "Finance", description: "Markets education and discussion. Not financial advice.", gradient: "from-yellow-600 to-amber-500" },
];

const CHAT_LINES = [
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
  "the grind is paying off",
  "chat is moving so fast :hype:",
  "instant classic moment",
  "love this energy :love:",
  "called it from the start",
];

const CLIP_TITLES = [
  "Insane clutch moment",
  "Chat loses it",
  "Perfect timing",
  "The comeback nobody expected",
  "Frame-perfect play",
  "Funniest death ever",
  "Crowd goes wild",
  "Speedrun PB pace!",
];

const VOD_TITLES = [
  "Full stream — community night",
  "Ranked session highlights",
  "Chat picks the game",
  "Weekend marathon VOD",
  "Q&A + gameplay",
  "Charity stream replay",
];

async function upsert(model: mongoose.Model<never>, seedKey: string, doc: Record<string, unknown>) {
  await (model as unknown as {
    updateOne: (f: object, u: object, o: object) => Promise<unknown>;
  }).updateOne({ seedKey }, { $setOnInsert: { ...doc, seedKey } }, { upsert: true });
}

async function main() {
  const dbName = mongoose.connection.name || process.env.MONGODB_URI?.split("/").pop()?.split("?")[0] || "";
  await connectDB();
  const actualDb = mongoose.connection.db?.databaseName ?? dbName;
  if (!actualDb.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${actualDb}`);
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
  const now = Date.now();

  // Categories
  for (const c of CATEGORIES) {
    await upsert(Category as never, `category:${c.slug}`, c);
  }

  // Users: streamers + viewers + demo accounts
  const userIds = new Map<string, mongoose.Types.ObjectId>();
  const demoUsers = [
    { username: "demo_streamer", displayName: "Demo Streamer", email: "streamer@example.test", role: "streamer" as const, bio: "Demo streamer account — try the dashboard, go live, create a prediction." },
    { username: "demo_viewer", displayName: "Demo Viewer", email: "viewer@example.test", role: "viewer" as const, bio: "Demo viewer account — follow, subscribe, bet points, clip moments." },
  ];
  for (const s of STREAMERS) {
    const email = `${s.username}@example.test`;
    await upsert(User as never, `user:${s.username}`, {
      email,
      username: s.username,
      displayName: s.displayName,
      passwordHash,
      avatarColor: avatarColorFor(s.username),
      bio: s.bio,
      role: "streamer",
      points: 2500,
    });
  }
  for (const v of VIEWERS) {
    await upsert(User as never, `user:${v}`, {
      email: `${v}@example.test`,
      username: v,
      displayName: v.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase()),
      passwordHash,
      avatarColor: avatarColorFor(v),
      bio: "",
      role: "viewer",
      points: 1000 + Math.floor(rand() * 4000),
    });
  }
  for (const d of demoUsers) {
    await upsert(User as never, `user:${d.username}`, {
      email: d.email,
      username: d.username,
      displayName: d.displayName,
      passwordHash,
      avatarColor: avatarColorFor(d.username),
      bio: d.bio,
      role: d.role,
      points: 5000,
    });
  }
  const allUsers = await User.find({ seedKey: { $exists: true } }).select("_id username").lean();
  for (const u of allUsers) userIds.set(u.username, u._id as mongoose.Types.ObjectId);

  // Channels
  const channelIds = new Map<string, mongoose.Types.ObjectId>();
  for (const s of STREAMERS) {
    const ownerId = userIds.get(s.username)!;
    await upsert(Channel as never, `channel:${s.slug}`, {
      ownerId,
      slug: s.slug,
      title: s.title,
      description: s.bio,
      categorySlug: s.categorySlug,
      gradient: s.gradient,
      isLive: s.live,
      startedAt: s.live ? new Date(now - Math.floor(rand() * 3_600_000) - 600_000) : null,
      viewerCount: s.live ? s.viewers : 0,
      followerCount: s.followers,
      subscriberCount: Math.floor(s.followers * (0.02 + rand() * 0.05)),
      slowmodeSeconds: s.slug === "coach-carter" ? 5 : 0,
      subscriberOnlyChat: s.slug === "pixel-pete",
      moderatorIds: [],
    });
  }
  // Demo streamer channel (offline, ready to go live)
  const demoOwner = userIds.get("demo_streamer")!;
  await upsert(Channel as never, "channel:demo-streamer", {
    ownerId: demoOwner,
    slug: "demo-streamer",
    title: "Demo Streamer — welcome in!",
    description: "Demo channel for trying the creator dashboard: go live (simulated), set slowmode, create predictions, and raid other channels.",
    categorySlug: "just-chatting",
    gradient: "from-emerald-500 to-teal-400",
    isLive: false,
    startedAt: null,
    viewerCount: 0,
    followerCount: 42,
    subscriberCount: 3,
    slowmodeSeconds: 0,
    subscriberOnlyChat: false,
    moderatorIds: [],
  });
  const allChannels = await Channel.find({ seedKey: { $exists: true } }).select("_id slug ownerId").lean();
  for (const c of allChannels) channelIds.set(c.slug, c._id as mongoose.Types.ObjectId);

  // Follows: demo_viewer follows several; viewers follow random streamers
  const demoViewerId = userIds.get("demo_viewer")!;
  const followTargets = ["nova-plays", "pixel-pete", "lofi-lena", "retro-rhea"];
  for (const slug of followTargets) {
    await upsert(Follow as never, `follow:demo_viewer:${slug}`, { userId: demoViewerId, channelId: channelIds.get(slug)! });
  }
  for (const v of VIEWERS) {
    const uid = userIds.get(v)!;
    const count = 1 + Math.floor(rand() * 4);
    const shuffled = [...STREAMERS].sort(() => rand() - 0.5).slice(0, count);
    for (const s of shuffled) {
      await upsert(Follow as never, `follow:${v}:${s.slug}`, { userId: uid, channelId: channelIds.get(s.slug)! });
    }
  }

  // Subscriptions: demo_viewer tier2 on nova-plays; demo-streamer gets 3 subs; random subs
  await upsert(Subscription as never, "sub:demo_viewer:nova-plays", { userId: demoViewerId, channelId: channelIds.get("nova-plays")!, tier: "tier2", founder: false });
  const demoChannelId = channelIds.get("demo-streamer")!;
  const demoSubs = [
    { user: "nova_fan", tier: "tier1" },
    { user: "pixelpete_fan", tier: "tier2" },
    { user: "lena_listener", tier: "tier1" },
  ];
  for (const ds of demoSubs) {
    await upsert(Subscription as never, `sub:${ds.user}:demo-streamer`, { userId: userIds.get(ds.user)!, channelId: demoChannelId, tier: ds.tier, founder: true });
  }
  for (const s of STREAMERS.slice(0, 8)) {
    const n = 3 + Math.floor(rand() * 6);
    for (let i = 0; i < n; i++) {
      const viewer = pick(VIEWERS);
      const tier = pick(["tier1", "tier1", "tier2", "tier3"] as const);
      await upsert(Subscription as never, `sub:${viewer}:${s.slug}`, {
        userId: userIds.get(viewer)!,
        channelId: channelIds.get(s.slug)!,
        tier,
        founder: i < 2,
      });
    }
  }

  // Chat messages for live channels
  const liveStreamers = STREAMERS.filter((s) => s.live);
  for (const s of liveStreamers) {
    const channelId = channelIds.get(s.slug)!;
    const ownerId = userIds.get(s.username)!;
    const count = 14;
    for (let i = 0; i < count; i++) {
      const isOwnerMsg = i === 0;
      const authorId = isOwnerMsg ? ownerId : userIds.get(pick(VIEWERS))!;
      const body = isOwnerMsg ? "Welcome in everyone! :wave: Thanks for hanging out." : pick(CHAT_LINES);
      const badges = isOwnerMsg ? ["OWNER"] : rand() > 0.75 ? ["SUB-1"] : [];
      await upsert(ChatMessage as never, `chat:${s.slug}:${i}`, {
        channelId,
        userId: authorId,
        body,
        badges,
      });
    }
  }

  // Clips + VODs
  for (const s of STREAMERS) {
    const channelId = channelIds.get(s.slug)!;
    const clipCount = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < clipCount; i++) {
      await upsert(Clip as never, `clip:${s.slug}:${i}`, {
        channelId,
        createdById: userIds.get(pick(VIEWERS))!,
        title: pick(CLIP_TITLES),
        durationSeconds: 15 + Math.floor(rand() * 45),
        viewCount: Math.floor(rand() * 5000),
        gradient: s.gradient,
      });
    }
    const vodCount = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < vodCount; i++) {
      await upsert(Vod as never, `vod:${s.slug}:${i}`, {
        channelId,
        title: pick(VOD_TITLES),
        durationSeconds: 1800 + Math.floor(rand() * 5400),
        viewCount: Math.floor(rand() * 20000),
        gradient: s.gradient,
      });
    }
  }

  // Notifications for demo_viewer + demo_streamer
  const notifSeeds = [
    { user: "demo_viewer", type: "go_live", title: "Nova Plays is live", body: "Chill variety night — come hang out!", channelSlug: "nova-plays" },
    { user: "demo_viewer", type: "go_live", title: "Pixel Pete is live", body: "RANKED GRIND TO DIAMOND — day 12", channelSlug: "pixel-pete" },
    { user: "demo_streamer", type: "new_subscriber", title: "New subscriber (simulated)", body: "Someone subscribed at tier1.", channelSlug: "demo-streamer" },
    { user: "demo_streamer", type: "new_follower", title: "New follower", body: "Someone followed your channel.", channelSlug: "demo-streamer" },
    { user: "demo_streamer", type: "raid", title: "Incoming raid from nova-plays (simulated)", body: "120 viewers raiding your channel.", channelSlug: "demo-streamer" },
  ];
  for (let i = 0; i < notifSeeds.length; i++) {
    const n = notifSeeds[i];
    await upsert(Notification as never, `notif:${n.user}:${i}`, {
      userId: userIds.get(n.user)!,
      type: n.type,
      title: n.title,
      body: n.body,
      channelSlug: n.channelSlug,
      read: false,
    });
  }

  // Prediction on nova-plays (open) + bets
  const novaChannelId = channelIds.get("nova-plays")!;
  await upsert(Prediction as never, "prediction:nova-plays:1", {
    channelId: novaChannelId,
    createdById: userIds.get("nova_plays")!,
    question: "Will Nova beat the final boss tonight?",
    options: [
      { label: "Yes, first try", totalPoints: 0 },
      { label: "Not tonight", totalPoints: 0 },
    ],
    status: "open",
  });
  const pred = await Prediction.findOne({ seedKey: "prediction:nova-plays:1" }).select("_id").lean();
  if (pred) {
    const bets = [
      { user: "demo_viewer", optionIndex: 0, points: 250 },
      { user: "nova_fan", optionIndex: 0, points: 500 },
      { user: "sam_watcher", optionIndex: 1, points: 150 },
    ];
    for (const b of bets) {
      await upsert(PredictionBet as never, `bet:nova-plays:${b.user}`, {
        predictionId: pred._id,
        userId: userIds.get(b.user)!,
        optionIndex: b.optionIndex,
        points: b.points,
      });
    }
    // Recompute totals idempotently from bets
    const allBets = await PredictionBet.find({ predictionId: pred._id }).lean();
    const totals = [0, 0];
    for (const b of allBets) totals[b.optionIndex] += b.points;
    await Prediction.findByIdAndUpdate(pred._id, {
      $set: { "options.0.totalPoints": totals[0], "options.1.totalPoints": totals[1] },
    });
  }

  // A raid record
  await upsert(Raid as never, "raid:nova-plays:pixel-pete", {
    fromChannelId: novaChannelId,
    toChannelId: channelIds.get("pixel-pete")!,
    viewerCount: 120,
  });

  // Counts
  const counts: [string, number][] = [
    ["users", await User.countDocuments({ seedKey: { $exists: true } })],
    ["categories", await Category.countDocuments({ seedKey: { $exists: true } })],
    ["channels", await Channel.countDocuments({ seedKey: { $exists: true } })],
    ["channelsLive", await Channel.countDocuments({ seedKey: { $exists: true }, isLive: true })],
    ["follows", await Follow.countDocuments({ seedKey: { $exists: true } })],
    ["subscriptions", await Subscription.countDocuments({ seedKey: { $exists: true } })],
    ["chatMessages", await ChatMessage.countDocuments({ seedKey: { $exists: true } })],
    ["clips", await Clip.countDocuments({ seedKey: { $exists: true } })],
    ["vods", await Vod.countDocuments({ seedKey: { $exists: true } })],
    ["notifications", await Notification.countDocuments({ seedKey: { $exists: true } })],
    ["predictions", await Prediction.countDocuments({ seedKey: { $exists: true } })],
    ["predictionBets", await PredictionBet.countDocuments({ seedKey: { $exists: true } })],
    ["raids", await Raid.countDocuments({ seedKey: { $exists: true } })],
  ];
  console.log("Seed complete (idempotent, seedKey upserts):");
  for (const [name, count] of counts) console.log(`  ${name}: ${count}`);
  console.log(`Demo password for all seeded accounts: ${DEMO_PASSWORD}`);
  console.log("Demo accounts:");
  console.log("  streamer@example.test / Demo1234! (streamer — dashboard, go live)");
  console.log("  viewer@example.test   / Demo1234! (viewer — follow, subscribe, bet, clip)");
  console.log("  nova_plays@example.test / Demo1234! (streamer, live now)");
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
