# Streamly — Kick-inspired live-streaming reference clone

**Streamly** is an independent reference implementation inspired by Kick's live-streaming product, built for learning. It is **not affiliated with or endorsed by Kick**. All brand names, people, channels, and data are fictional. Streams are **simulated** (gradient players with ticking viewer counts and ambient chat) — no real video is transmitted, and subscriptions/payouts are simulated with fictional money.

## Features

### Core streaming
- Auth: register/login/logout with httpOnly JWT cookie (viewer or streamer accounts, display name, deterministic avatar color)
- Browse live channels sorted by viewers, categories with live counts, category detail pages
- Watch page: simulated gradient player (play/pause, mute, fullscreen, LIVE badge, ticking viewers), channel bar with Follow/Subscribe
- Live chat: send/list with polling, subscriber badges (SUB-1/2/3, MOD, OWNER, FOUNDER), text emotes (`:hype:` etc.), slowmode, subscriber-only mode, moderation (delete messages)
- Follow channels (sidebar pins followed channels, live first) and simulated subscriptions with 3 tiers
- Clips: list per channel, create a clip from a live moment (simulated); VODs list
- Notifications: go-live, new subscriber/follower, raid, prediction resolved, clip created — unread badge, mark-all-read
- Search channels/categories (regex-escaped, min 2 chars)
- Streamer dashboard: create/edit channel, go live (simulated) with title/category, chat-mode toggles, stats
- Settings: display name, bio, avatar color, notification preference, my subscriptions, points balance

### Creative enhancements
- **Hype Train meter** — level 0–5 computed from chat activity (last 2 min), recent subs, and viewer count; shown on the watch page
- **Channel-points predictions** — streamers create a 2-option prediction; viewers bet simulated points; owner locks and resolves; winners are paid proportionally from the pool (integer points, atomic balance updates)
- **Raid simulation** — a live streamer raids another live channel: target gains viewers and receives a notification
- **Creator payout estimator** — dashboard card breaking down subscribers by tier × price × 95% share plus a follower bonus, in integer minor units (all simulated)
- **Subscriber perks** — tier badges in chat, FOUNDER badge for the first 10 subscribers, subscriber-only chat mode

## Scalability notes

- Modular monolith: thin routes → services (business logic + authorization) → Mongoose models; `lib/events.ts#publish` is the realtime seam (swap the no-op for SSE/WebSocket later without touching services)
- Stateless JWT sessions (jose, httpOnly cookie); passwords hashed with bcryptjs (cost 12)
- Cursor pagination for chat/notifications; server-clamped limits (max 100); lean queries with projections and batched hydration (≤5 queries/request)
- Indexes match hot paths: `{isLive, viewerCount}`, `{channelId, createdAt, _id}` for chat, unique `{userId, channelId}` for follows/subs/bets, text index on channel title/slug
- Atomic counters (`$inc`) for follower/subscriber counts and prediction pools; ownership-hiding 404s; central `{ok, data|error}` envelope; Zod `.strict()` validation at every boundary (locked identity fields rejected)
- Idempotent seeding via unique `seedKey` upserts (running seed twice is a no-op)

## Setup

Prerequisites: Node 20+, local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # set JWT_SECRET to 32+ random characters
npm run seed
npm run dev                  # http://127.0.0.1:4002
# or: npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|----------|----------|---------|---------|
| `PORT` | No (default 4002) | `4002` | Server port (pinned for this clone) |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/kick_ref` | Mongo connection string (own `kick_ref` database) |
| `JWT_SECRET` | Yes (≥32 chars) | `replace-with-at-least-32-random-characters` | Signs session JWTs |

## Demo accounts

All seeded accounts share the password **`Demo1234!`** (bcrypt-hashed in DB).

| Email | Password | Role | Try first |
|-------|----------|------|-----------|
| `streamer@example.test` | `Demo1234!` | streamer | Dashboard → Go live (simulated), set slowmode, create a prediction, raid a channel |
| `viewer@example.test` | `Demo1234!` | viewer | Watch Nova Plays, chat (SUB-2 badge), bet points, clip a moment |
| `nova_plays@example.test` | `Demo1234!` | streamer | A seeded live channel with an open prediction |

Seeded world: 38 users (18 streamers + 18 viewers + 2 demo), 19 channels (12 live), 10 categories, 52 follows, 39 subscriptions, 168 chat messages, 55 clips, 30 VODs, 5 notifications, 1 open prediction with 3 bets, 1 raid.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run seed   # counts printed
npm run seed   # identical counts (idempotent)
PORT=4002 npm run start &
BASE_URL=http://127.0.0.1:4002 npm run smoke
```

## API

All responses use `{ ok: true, data, meta? }` or `{ ok: false, error: { code, message } }`.

| Method | Path | Auth | Summary |
|--------|------|------|---------|
| GET | `/api/health` | – | DB ping |
| POST | `/api/auth/register` | – | Create account (201, sets cookie) |
| POST | `/api/auth/login` | – | Login (sets httpOnly cookie) |
| POST | `/api/auth/logout` | – | Clear cookie |
| GET | `/api/auth/me` | – | `{user}` or `{user:null}` (200) |
| PATCH | `/api/users/me` | user | Update displayName/bio/avatarColor/notifyGoLive |
| GET | `/api/channels?live=true&category=&limit=` | – | Live channels sorted by viewers |
| POST | `/api/channels` | streamer | Create channel |
| GET/PATCH | `/api/channels/me` | owner | Own channel |
| POST/DELETE | `/api/channels/me/live` | owner | Go live / end stream (simulated) |
| PATCH | `/api/channels/me/chat-mode` | owner | Slowmode / subscriber-only |
| POST/DELETE | `/api/channels/me/moderators` | owner | Add/remove moderator |
| GET | `/api/channels/[slug]` | – | Channel detail (+follow/sub state) |
| POST/DELETE | `/api/channels/[slug]/follow` | user | Follow/unfollow |
| POST/DELETE | `/api/channels/[slug]/subscribe` | user | Subscribe tier1/2/3 (simulated) / cancel |
| GET/POST | `/api/channels/[slug]/chat` | POST: user | Chat list (cursor) / send |
| DELETE | `/api/chat/[id]` | author/mod/owner | Delete chat message |
| GET/POST | `/api/channels/[slug]/clips` | POST: user | Clips list / create (live only) |
| GET | `/api/channels/[slug]/vods` | – | VODs list |
| GET | `/api/channels/[slug]/hype` | – | Hype train level (simulated) |
| GET/POST | `/api/channels/[slug]/predictions` | POST: owner | List / create prediction |
| POST | `/api/channels/[slug]/predictions/bet` | user | Bet simulated points |
| POST | `/api/channels/[slug]/predictions/lock` | owner | Lock betting |
| POST | `/api/channels/[slug]/predictions/resolve` | owner | Resolve + pay winners (simulated) |
| POST | `/api/channels/[slug]/raid` | owner | Raid a live channel (simulated) |
| GET | `/api/categories` | – | Categories with live counts |
| GET | `/api/categories/[slug]` | – | Category + live channels |
| GET/POST | `/api/notifications` | user | List (cursor) / mark read |
| GET | `/api/notifications/[id]` | user | One notification (own only) |
| GET | `/api/search?q=` | – | Search channels + categories |
| GET | `/api/me/dashboard` | user | Channel stats + payout estimator |
| GET | `/api/me/following` | user | Followed channels |
| GET | `/api/me/subscriptions` | user | My subscriptions |

Error codes: `400` validation · `401` unauthenticated · `403` forbidden (visible resource) · `404` not found/hidden · `409` conflict · `429` slowmode · `503` DB unavailable.

## Simulation boundary

- **Real:** auth (bcrypt + JWT), authorization, chat CRUD + moderation, follows, notifications, predictions state machine and points ledger, pagination, search.
- **Simulated (labeled in UI):** video (gradient player, no media), viewer counts (seeded + client ticking), ambient chat bots, subscriptions/payments (fictional prices, no charge), payouts (estimator only), raids (viewer boost + notification), hype meter.
- Seams: `lib/events.ts#publish` for realtime; services own all rules so real video/payment adapters can drop in behind the same interfaces.

## Known limitations

- No real video/audio streaming — players are animated gradients labeled “Simulated”.
- Chat/hype/notifications poll (4–20s) instead of push; the event seam is a no-op logger.
- Viewer counts tick client-side for display; the server value changes only on go-live/raid.
- Channel creation requires a streamer-role account (register one or use the demo streamer).
- No password reset, email verification, or OAuth; no image uploads (gradient thumbnails + initials avatars only).
- Rate limiting is input clamping + slowmode only (no IP throttling).
