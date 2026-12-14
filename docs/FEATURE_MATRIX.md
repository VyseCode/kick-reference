# Streamly — Feature Matrix

Reference clone inspired by Kick-style live streaming. Brand: **Streamly** (fictional).
Streams are **simulated** (gradient players, ticking viewer counts, ambient chat) — no real video.

Tier key: T0 core loop · T1 product completeness · T2 depth · T3 polish · ★ creative enhancement

## Core workflows

| # | Feature | Actor | Workflow steps | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|----------|------------|------------|------|
| 1 | Register | Guest | Open auth modal → email/username/display name/password → 201 + httpOnly cookie | POST /api/auth/register | AuthModal | Duplicate email/username 409; weak password 400; unknown fields 400 | T0 |
| 2 | Login / logout | User | Credentials → JWT cookie; logout clears cookie | POST /api/auth/login, /logout | AuthModal, avatar menu | Wrong password 401; tampered token 401 | T0 |
| 3 | Session boot | Any | GET /me returns {user:null} 200 when logged out | GET /api/auth/me | AuthProvider | Never 401 on /me | T0 |
| 4 | Browse live channels | Any | Home loads live grid sorted by viewers desc | GET /api/channels?live=true | HomeView grid | Empty → EmptyState; limit clamped ≤100 | T0 |
| 5 | Categories row | Any | Category cards with live counts → category page | GET /api/categories | HomeView, /categories/[slug] | Unknown slug 404 | T0 |
| 6 | Watch stream (simulated) | Any | Open /[slug] → gradient player, LIVE badge, ticking viewers | GET /api/channels/[slug] | WatchView + SimulatedPlayer | Offline channel shows offline panel | T0 |
| 7 | Live chat read | Any | Poll chat every 3s; DB messages + deterministic ambient bots | GET /api/channels/[slug]/chat | LiveChat | Cursor walk; ambient labeled simulated | T0 |
| 8 | Live chat send | Logged-in | Type → Enter → message appears with badges | POST /api/channels/[slug]/chat | LiveChat input | Logged out → prompt login; empty 400; >500 chars 400 | T0 |
| 9 | Slowmode | Streamer sets, viewers obey | Owner sets 0–120s; server rejects early sends 429 | PATCH /api/channels/me/chat-mode | Dashboard toggle, chat countdown | Owner exempt; boundary ±1s | T1 |
| 10 | Subscriber-only chat | Streamer sets | Toggle on → non-subs blocked 403 with notice | PATCH /api/channels/me/chat-mode | Dashboard toggle, chat banner | Owner exempt | T1 |
| 11 | Chat moderation | Owner/mod | Hover message → delete; server checks role | DELETE /api/chat/[id] | LiveChat hover action | Non-mod 403; missing 404 | T1 |
| 12 | Follow channel | Logged-in | Follow button → sidebar updates, follower count +1 | POST/DELETE /api/channels/[slug]/follow | WatchView, Sidebar | Self-follow 400; duplicate idempotent | T0 |
| 13 | Subscribe (simulated) | Logged-in | Pick tier T1/T2/T3 → simulated checkout → badge | POST/DELETE /api/channels/[slug]/subscribe | Subscribe modal | Self-sub 400; tier enum validated | T1 |
| 14 | Create channel | Streamer | Dashboard form: slug/title/category/gradient → channel live-ready | POST /api/channels | Dashboard | Slug conflict 409; viewer role 403 | T0 |
| 15 | Edit channel | Owner | PATCH title/description/category/gradient | PATCH /api/channels/me | Dashboard | Locked fields 400; empty PATCH 400 | T1 |
| 16 | Go live (simulated) | Owner | Set title+category → isLive, startedAt; followers notified | POST /api/channels/me/live | Dashboard, WatchView | Already live 409; offline toggle ends | T0 |
| 17 | Clips list | Any | Channel clips tab/grid | GET /api/channels/[slug]/clips | WatchView clips tab | Empty state | T1 |
| 18 | Create clip (simulated) | Logged-in | "Clip it" on live channel → clip record from live moment | POST /api/channels/[slug]/clips | WatchView button | Offline channel 409 | T1 |
| 19 | VODs list | Any | Past broadcasts with durations/views | GET /api/channels/[slug]/vods | WatchView VOD tab | Empty state | T1 |
| 20 | Notifications | Logged-in | Go-live/sub/raid/prediction events → inbox, unread badge | GET /api/notifications, POST read | Header bell dropdown | Mark-all-read; deep link to channel | T1 |
| 21 | Search | Any | Header search → channels + categories dropdown | GET /api/search?q= | Header dropdown | q=".*" escaped; <2 chars → [] | T1 |
| 22 | Streamer dashboard stats | Owner | Viewers/followers/subs/clips cards | GET /api/me/dashboard | /dashboard | Viewer role sees upsell to create channel | T1 |
| 23 | Settings profile | Logged-in | Display name, bio, avatar color | PATCH /api/users/me | /settings | Locked fields 400 | T1 |
| 24 | Points balance | Logged-in | Simulated channel-points balance shown in header/settings | User.points | Header chip, Settings | Never negative; bet validation | T2 |

## Secondary features

| # | Feature | Actor | Workflow steps | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|----------|------------|------------|------|
| 25 | Followed channels sidebar | Logged-in | Sidebar lists followed live first with viewer counts | GET /api/me/following | Sidebar | Logged out → recommended live | T1 |
| 26 | Recommended channels | Any | Sidebar/home recommendations when not following | GET /api/channels?live=true&limit=8 | Sidebar | — | T2 |
| 27 | Category detail page | Any | Hero + live channels in category | GET /api/categories/[slug]/channels | /categories/[slug] | No live channels → empty state | T1 |
| 28 | Channel about panel | Any | Bio, socials placeholder links, stats | GET /api/channels/[slug] | WatchView about tab | — | T2 |
| 29 | Emote text badges | Any | `:wave:` etc. render as styled pills in chat | ChatMessage body parse | LiveChat | Unknown emote stays text | T2 |
| 30 | Chat badges | System | SUB tier / MOD / OWNER badges from subscription+role | computed in chat-service | LiveChat | Cancelled sub loses badge | T1 |
| 31 | Avatar colors | System | Deterministic hue initials avatar | User.avatarColor | Avatar component | — | T2 |
| 32 | Pagination (cursor) | Any | Chat + notifications cursor walk, no dupes/gaps | cursor params | Lists | Tampered cursor 400 | T1 |
| 33 | Toasts | Any | Success/error feedback for mutations | client only | ToastProvider | role=status aria-live | T3 |
| 34 | Keyboard: Esc closes layers | Any | Modals/menus close top-down, focus restored | client only | Modal, menus | Focus trap in modal | T3 |
| 35 | Responsive layout | Any | ≥1024 full rails; <1024 icon rail; <768 single pane | CSS tokens | Layout | No horizontal scroll | T2 |

## Settings / admin / discover / search surfaces

| # | Feature | Actor | Workflow steps | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|----------|------------|------------|------|
| 36 | Settings page | Logged-in | Profile form + notification preference + my subscriptions | PATCH /api/users/me, GET dashboard | /settings | Unauth → login prompt | T1 |
| 37 | Moderator management | Owner | Add/remove moderator by username | POST/DELETE /api/channels/me/moderators | Dashboard | Cannot mod self; unknown user 404 | T2 |
| 38 | Discover: top categories | Any | Sorted by live channel count | GET /api/categories | HomeView | — | T2 |
| 39 | Search empty state | Any | No hits → honest empty message | GET /api/search | Header dropdown | — | T2 |
| 40 | Health endpoint | System | DB ping | GET /api/health | — | 503 when DB down | T1 |

## Creative enhancements ★

| # | Feature | Actor | Workflow steps | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|----------|------------|------------|------|
| 41 | ★ Hype Train meter | System | Chat activity last 2 min + recent subs → level 0–5 progress bar | GET /api/channels/[slug]/hype | WatchView meter | Quiet chat → level 0 | ★ |
| 42 | ★ Channel-points predictions | Owner creates, viewers bet | Create question+2 options → bets deduct points → lock → resolve pays winners proportionally | POST /api/channels/[slug]/predictions, /bet, /resolve | WatchView panel, Dashboard creator | Insufficient points 400; double-resolve 409; bet on locked 409 | ★ |
| 43 | ★ Raid simulation | Owner | Pick live target → raid record, target viewers boosted, owner notified | POST /api/channels/[slug]/raid | Dashboard raid launcher | Self-raid 400; offline target 409 | ★ |
| 44 | ★ Creator payout estimator | Owner | Subs by tier × price × 95% share + follower bonus → monthly estimate breakdown | GET /api/me/dashboard | Dashboard payout card | Zero subs → $0 breakdown | ★ |
| 45 | ★ Subscriber perks | System | Tier badges, subscriber-only chat, founder badge for first 10 subs | chat-service badges | LiveChat, Subscribe modal | Tier change updates badge | ★ |

## Platform polish

| # | Feature | Actor | Workflow steps | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------------|----------|------------|------------|------|
| 46 | Error envelope | System | All failures {ok:false,error:{code,message}} | lib/errors.ts | api client | No stack/secret leakage | T1 |
| 47 | Ownership-hiding 404 | System | Non-owner private resources → 404 not 403 | services | — | Dashboard of others n/a | T1 |
| 48 | Rate-limit friendly validation | System | Auth/search/mutation input clamped server-side | zod + clamp | — | limit>100 clamped | T2 |
| 49 | Loading skeletons | Any | Geometry-matching skeletons on home/watch | client | Skeleton components | — | T3 |
| 50 | Simulated labeling | System | "Simulated stream" badges on player/chat/payouts | client copy | Player, chat, dashboard | Never implies real video/money | T1 |
| 51 | Idempotent seed | Dev | seedKey upserts; twice = no-op | scripts/seed.ts | CLI counts | DB-name guard | T1 |
| 52 | Event seam | System | Mutations publish event-shaped payloads (no-op now) | lib/events.ts | — | Swap to SSE later | T2 |
