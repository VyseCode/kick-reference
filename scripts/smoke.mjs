const BASE = process.env.BASE_URL || "http://127.0.0.1:4002";
let failures = 0;
let checks = 0;

function assert(cond, label, extra = "") {
  checks++;
  if (!cond) {
    failures++;
    console.error(`FAIL: ${label} ${extra}`);
  } else {
    console.log(`ok: ${label}`);
  }
}

class Jar {
  constructor() { this.cookies = new Map(); }
  absorb(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const c of setCookies) {
      const [pair] = c.split(";");
      const idx = pair.indexOf("=");
      if (idx > 0) this.cookies.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
  }
  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function req(jar, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(jar && jar.header() ? { Cookie: jar.header() } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (jar) jar.absorb(res);
  let json = null;
  try { json = await res.json(); } catch { json = null; }
  return { status: res.status, json, headers: res.headers };
}

function expectErrorShape(r, label) {
  assert(r.json && r.json.ok === false && r.json.error && typeof r.json.error.code === "string" && typeof r.json.error.message === "string", `${label}: error envelope`, JSON.stringify(r.json).slice(0, 200));
  const raw = JSON.stringify(r.json ?? {});
  assert(!raw.includes("passwordHash") && !raw.includes("JWT_SECRET") && !raw.includes("MONGODB_URI"), `${label}: no secret leakage`);
}

async function main() {
  // Health
  let r = await req(null, "GET", "/api/health");
  assert(r.status === 200 && r.json?.data?.status === "ok", "health 200", `got ${r.status}`);

  // /me unauthenticated -> 200 {user:null}
  r = await req(null, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "me unauthenticated 200 null user", `got ${r.status}`);

  // Register weak password -> 400
  r = await req(null, "POST", "/api/auth/register", { email: "weak@example.test", username: "weakuser", displayName: "Weak", password: "short" });
  assert(r.status === 400, "register weak password 400", `got ${r.status}`);
  expectErrorShape(r, "register weak");

  // Register fresh viewer (unique per run via timestamp suffix on username)
  const suffix = String(Date.now()).slice(-6);
  const viewerJar = new Jar();
  r = await req(viewerJar, "POST", "/api/auth/register", {
    email: `smoke_viewer_${suffix}@example.test`,
    username: `smokev${suffix}`,
    displayName: "Smoke Viewer",
    password: "Demo1234!",
    role: "viewer",
  });
  assert(r.status === 201 && r.json?.data?.user?.username === `smokev${suffix}`, "register viewer 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  assert((r.headers.get("set-cookie") ?? "").includes("HttpOnly"), "register sets httpOnly cookie");

  // Duplicate email -> 409
  r = await req(null, "POST", "/api/auth/register", {
    email: `smoke_viewer_${suffix}@example.test`,
    username: `other${suffix}`,
    displayName: "Dup",
    password: "Demo1234!",
  });
  assert(r.status === 409, "register duplicate email 409", `got ${r.status}`);

  // Wrong password -> 401
  r = await req(null, "POST", "/api/auth/login", { email: `smoke_viewer_${suffix}@example.test`, password: "WrongPass1!" });
  assert(r.status === 401, "login wrong password 401", `got ${r.status}`);

  // Login seeded demo viewer
  const demoJar = new Jar();
  r = await req(demoJar, "POST", "/api/auth/login", { email: "viewer@example.test", password: "Demo1234!" });
  assert(r.status === 200 && r.json?.data?.user?.username === "demo_viewer", "login demo viewer 200", `got ${r.status}`);

  // Tampered cookie -> /me null (200), mutation 401
  const badJar = new Jar();
  badJar.cookies.set("streamly_session", "tampered.token.value");
  r = await req(badJar, "GET", "/api/auth/me");
  assert(r.status === 200 && r.json?.data?.user === null, "tampered token /me null", `got ${r.status}`);
  r = await req(badJar, "POST", "/api/channels/nova-plays/chat", { body: "hi" });
  assert(r.status === 401, "tampered token mutation 401", `got ${r.status}`);

  // Browse live channels sorted desc
  r = await req(null, "GET", "/api/channels?live=true&limit=5");
  assert(r.status === 200 && Array.isArray(r.json?.data?.channels) && r.json.data.channels.length > 0, "browse live channels", `got ${r.status}`);
  const viewers = r.json.data.channels.map((c) => c.viewerCount);
  assert(viewers.every((v, i) => i === 0 || viewers[i - 1] >= v), "live channels sorted by viewers desc");
  assert(r.json.data.channels.every((c) => c.isLive === true), "live filter only live");

  // Limit clamp: limit=9999 still 200 and <=100 items
  r = await req(null, "GET", "/api/channels?live=true&limit=9999");
  assert(r.status === 200 && r.json.data.channels.length <= 100, "limit clamped", `got ${r.json?.data?.channels?.length}`);

  // Categories with counts
  r = await req(null, "GET", "/api/categories");
  assert(r.status === 200 && r.json.data.categories.length >= 10, "categories >=10", `got ${r.json?.data?.categories?.length}`);
  assert(r.json.data.categories.some((c) => c.slug === "just-chatting"), "just-chatting category exists");

  // Category detail + unknown 404
  r = await req(null, "GET", "/api/categories/gaming");
  assert(r.status === 200 && r.json.data.category.slug === "gaming", "category detail gaming");
  r = await req(null, "GET", "/api/categories/does-not-exist");
  assert(r.status === 404, "unknown category 404", `got ${r.status}`);
  expectErrorShape(r, "unknown category");

  // Search: hit, miss, regex escape
  r = await req(null, "GET", "/api/search?q=nova");
  assert(r.status === 200 && r.json.data.channels.some((c) => c.slug === "nova-plays"), "search nova hit");
  r = await req(null, "GET", "/api/search?q=zzzznope");
  assert(r.status === 200 && r.json.data.channels.length === 0, "search miss empty");
  r = await req(null, "GET", "/api/search?q=.*");
  assert(r.status === 200, "search .* escaped 200", `got ${r.status}`);

  // Channel detail + 404
  r = await req(demoJar, "GET", "/api/channels/nova-plays");
  assert(r.status === 200 && r.json.data.channel.slug === "nova-plays", "channel detail nova-plays");
  assert(r.json.data.channel.subscription?.tier === "tier2", "demo_viewer tier2 sub on nova-plays", JSON.stringify(r.json.data.channel.subscription));
  r = await req(null, "GET", "/api/channels/no-such-channel");
  assert(r.status === 404, "unknown channel 404", `got ${r.status}`);

  // Chat list + ambient
  r = await req(null, "GET", "/api/channels/nova-plays/chat?limit=10&ambient=1");
  assert(r.status === 200 && r.json.data.messages.length > 0 && r.json.data.ambient.length > 0, "chat list + ambient", `got ${r.status} msgs=${r.json?.data?.messages?.length}`);
  assert(r.json.data.messages[0].author?.username, "chat message has author");

  // Chat send unauthenticated -> 401
  r = await req(null, "POST", "/api/channels/nova-plays/chat", { body: "hello" });
  assert(r.status === 401, "chat send unauth 401", `got ${r.status}`);

  // Chat send as demo viewer
  r = await req(demoJar, "POST", "/api/channels/nova-plays/chat", { body: "smoke test hello :hype:" });
  assert(r.status === 201 && r.json.data.message.body.includes("smoke test"), "chat send 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  assert(r.json.data.message.badges.includes("SUB-2"), "chat badges include SUB-2", JSON.stringify(r.json.data.message.badges));
  assert(r.json.data.message.emotes?.includes("hype"), "chat emotes parsed");
  const smokeMsgId = r.json.data.message.id;

  // Chat send empty -> 400
  r = await req(demoJar, "POST", "/api/channels/nova-plays/chat", { body: "   " });
  assert(r.status === 400, "chat empty 400", `got ${r.status}`);

  // Chat delete by author
  r = await req(demoJar, "DELETE", `/api/chat/${smokeMsgId}`);
  assert(r.status === 200 && r.json.data.deleted === true, "chat delete by author", `got ${r.status}`);

  // Follow (fresh viewer) + duplicate idempotent + self-follow via demo streamer later
  r = await req(viewerJar, "POST", "/api/channels/lofi-lena/follow");
  assert(r.status === 200 && r.json.data.following === true, "follow 200", `got ${r.status}`);
  r = await req(viewerJar, "POST", "/api/channels/lofi-lena/follow");
  assert(r.status === 200, "follow duplicate idempotent 200", `got ${r.status}`);
  r = await req(viewerJar, "GET", "/api/me/following");
  assert(r.status === 200 && r.json.data.channels.some((c) => c.slug === "lofi-lena"), "following list includes lofi-lena");

  // Subscribe simulated (fresh viewer, tier1 on retro-rhea)
  r = await req(viewerJar, "POST", "/api/channels/retro-rhea/subscribe", { tier: "tier1" });
  assert(r.status === 201 && r.json.data.simulated === true, "subscribe simulated 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(viewerJar, "POST", "/api/channels/retro-rhea/subscribe", { tier: "tier9" });
  assert(r.status === 400, "subscribe bad tier 400", `got ${r.status}`);

  // Clips list + create on live
  r = await req(null, "GET", "/api/channels/nova-plays/clips?limit=5");
  assert(r.status === 200 && r.json.data.clips.length > 0, "clips list", `got ${r.json?.data?.clips?.length}`);
  r = await req(viewerJar, "POST", "/api/channels/nova-plays/clips", { title: "Smoke clip moment", durationSeconds: 30 });
  assert(r.status === 201 && r.json.data.clip.title === "Smoke clip moment", "clip create 201", `got ${r.status}`);
  // Clip on offline channel -> 409
  r = await req(viewerJar, "POST", "/api/channels/bookish-ben/clips", { title: "nope" });
  assert(r.status === 409, "clip offline 409", `got ${r.status}`);

  // VODs list
  r = await req(null, "GET", "/api/channels/nova-plays/vods?limit=5");
  assert(r.status === 200 && r.json.data.vods.length > 0, "vods list", `got ${r.json?.data?.vods?.length}`);

  // Hype
  r = await req(null, "GET", "/api/channels/nova-plays/hype");
  assert(r.status === 200 && typeof r.json.data.hype.level === "number" && r.json.data.hype.simulated === true, "hype meter", `got ${r.status}`);

  // Predictions: active exists (seeded), bet as fresh viewer
  r = await req(null, "GET", "/api/channels/nova-plays/predictions");
  assert(r.status === 200 && r.json.data.active?.question?.includes("boss"), "seeded prediction active", `got ${JSON.stringify(r.json?.data?.active).slice(0, 150)}`);
  r = await req(viewerJar, "POST", "/api/channels/nova-plays/predictions/bet", { optionIndex: 0, points: 100 });
  assert(r.status === 201 && r.json.data.simulated === true, "prediction bet 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(viewerJar, "POST", "/api/channels/nova-plays/predictions/bet", { optionIndex: 1, points: 50 });
  assert(r.status === 409, "prediction double bet 409", `got ${r.status}`);
  r = await req(viewerJar, "POST", "/api/channels/nova-plays/predictions/bet", { optionIndex: 0, points: 999999 });
  assert(r.status === 400 || r.status === 409, "prediction bet over balance/duplicate handled", `got ${r.status}`);

  // Notifications for demo viewer
  r = await req(demoJar, "GET", "/api/notifications?limit=10");
  assert(r.status === 200 && Array.isArray(r.json.data.notifications), "notifications list", `got ${r.status}`);
  assert(typeof r.json.data.unreadCount === "number", "notifications unreadCount");
  r = await req(demoJar, "POST", "/api/notifications", { all: true });
  assert(r.status === 200 && typeof r.json.data.updated === "number", "notifications mark all read", `got ${r.status}`);

  // Streamer flow: login demo streamer, dashboard, go live, chat-mode, prediction create/lock/resolve, raid
  const streamerJar = new Jar();
  r = await req(streamerJar, "POST", "/api/auth/login", { email: "streamer@example.test", password: "Demo1234!" });
  assert(r.status === 200 && r.json.data.user.role === "streamer", "login demo streamer", `got ${r.status}`);
  r = await req(streamerJar, "GET", "/api/me/dashboard");
  assert(r.status === 200 && r.json.data.channel?.slug === "demo-streamer", "dashboard channel", `got ${r.status}`);
  assert(r.json.data.payout?.simulated === true && typeof r.json.data.payout.totalMinor === "number", "payout estimator simulated", JSON.stringify(r.json.data.payout).slice(0, 200));

  r = await req(streamerJar, "POST", "/api/channels/me/live", { title: "Smoke stream — hello chat!", categorySlug: "just-chatting" });
  assert(r.status === 200 && r.json.data.channel.isLive === true, "go live simulated", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(streamerJar, "POST", "/api/channels/me/live", { title: "again", categorySlug: "" });
  assert(r.status === 409, "go live twice 409", `got ${r.status}`);

  // Slowmode: set 30s, fresh viewer sends twice -> second 429 (not owner/mod)
  r = await req(streamerJar, "PATCH", "/api/channels/me/chat-mode", { slowmodeSeconds: 30 });
  assert(r.status === 200 && r.json.data.channel.slowmodeSeconds === 30, "set slowmode 30", `got ${r.status}`);
  r = await req(viewerJar, "POST", "/api/channels/demo-streamer/chat", { body: "first slowmode msg" });
  assert(r.status === 201, "slowmode first msg 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 150)}`);
  r = await req(viewerJar, "POST", "/api/channels/demo-streamer/chat", { body: "second too fast" });
  assert(r.status === 429, "slowmode second msg 429", `got ${r.status}`);
  // Subscriber-only: fresh viewer not subscribed to demo-streamer -> 403 (after slowmode reset)
  r = await req(streamerJar, "PATCH", "/api/channels/me/chat-mode", { slowmodeSeconds: 0, subscriberOnlyChat: true });
  assert(r.status === 200 && r.json.data.channel.subscriberOnlyChat === true, "subscriber-only on", `got ${r.status}`);
  r = await req(viewerJar, "POST", "/api/channels/demo-streamer/chat", { body: "can i chat?" });
  assert(r.status === 403, "subscriber-only blocks non-sub 403", `got ${r.status}`);
  r = await req(streamerJar, "PATCH", "/api/channels/me/chat-mode", { subscriberOnlyChat: false });
  assert(r.status === 200, "subscriber-only off", `got ${r.status}`);

  // Prediction lifecycle on demo-streamer
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/predictions", { question: "Will we hit 100 viewers?", options: ["Yes", "No"] });
  assert(r.status === 201, "prediction create 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(demoJar, "POST", "/api/channels/demo-streamer/predictions/bet", { optionIndex: 0, points: 200 });
  assert(r.status === 201, "prediction bet on demo channel", `got ${r.status}`);
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/predictions/lock");
  assert(r.status === 200 && r.json.data.prediction.status === "locked", "prediction lock", `got ${r.status}`);
  r = await req(demoJar, "POST", "/api/channels/demo-streamer/predictions/bet", { optionIndex: 1, points: 10 });
  assert(r.status === 409, "bet on locked 409", `got ${r.status}`);
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/predictions/resolve", { winningOptionIndex: 0 });
  assert(r.status === 200 && r.json.data.simulated === true && r.json.data.winnersPaid >= 1, "prediction resolve pays winners", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/predictions/resolve", { winningOptionIndex: 0 });
  assert(r.status === 409, "prediction double resolve 409", `got ${r.status}`);

  // Raid simulated
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/raid", { targetSlug: "nova-plays" });
  assert(r.status === 201 && r.json.data.simulated === true, "raid simulated 201", `got ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
  r = await req(streamerJar, "POST", "/api/channels/demo-streamer/raid", { targetSlug: "demo-streamer" });
  assert(r.status === 400, "self raid 400", `got ${r.status}`);

  // Moderator add (demo streamer adds demo_viewer), then mod deletes a message
  r = await req(streamerJar, "POST", "/api/channels/me/moderators", { username: "demo_viewer" });
  assert(r.status === 200 || r.status === 409, "add moderator (or already mod on rerun)", `got ${r.status} ${JSON.stringify(r.json).slice(0, 150)}`);
  r = await req(demoJar, "POST", "/api/channels/demo-streamer/chat", { body: "mod delete me" });
  assert(r.status === 201, "msg to delete 201", `got ${r.status}`);
  const modMsgId = r.json.data.message.id;
  r = await req(demoJar, "DELETE", `/api/chat/${modMsgId}`);
  assert(r.status === 200, "moderator deletes message", `got ${r.status}`);

  // End stream
  r = await req(streamerJar, "DELETE", "/api/channels/me/live");
  assert(r.status === 200 && r.json.data.channel.isLive === false, "end stream", `got ${r.status}`);

  // Viewer cannot create channel -> 403
  r = await req(demoJar, "POST", "/api/channels", { slug: "viewer-chan", title: "Nope" });
  assert(r.status === 403, "viewer create channel 403", `got ${r.status}`);

  // Profile update + locked field 400
  r = await req(demoJar, "PATCH", "/api/users/me", { bio: "smoke bio" });
  assert(r.status === 200 && r.json.data.user.bio === "smoke bio", "profile patch", `got ${r.status}`);
  r = await req(demoJar, "PATCH", "/api/users/me", { points: 999999 });
  assert(r.status === 400, "profile locked field 400", `got ${r.status}`);
  r = await req(demoJar, "PATCH", "/api/users/me", {});
  assert(r.status === 400, "profile empty patch 400", `got ${r.status}`);

  // Logout then reuse -> mutation 401
  r = await req(viewerJar, "POST", "/api/auth/logout");
  assert(r.status === 200, "logout 200", `got ${r.status}`);
  r = await req(viewerJar, "POST", "/api/channels/nova-plays/chat", { body: "after logout" });
  assert(r.status === 401, "post-logout mutation 401", `got ${r.status}`);

  console.log(`\nSmoke: ${checks - failures}/${checks} passed, ${failures} failed`);
  if (failures > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Smoke crashed:", err);
  process.exit(1);
});
