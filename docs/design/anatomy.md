# Streamly — Anatomy Map (Kick-inspired, fictional brand)

Studied from Kick web at desktop width. Brand: **Streamly**. No copied logos/assets.

## Layout regions

- **Header (fixed top, 56px):** logo left (geometric play mark + wordmark), centered search
  (max-width 420px, rounded-full dark input), right cluster: points chip, bell with unread
  dot, avatar menu — or Login (ghost) / Sign up (accent) when logged out.
- **Left sidebar (248px, collapsible to 72px icon rail):** "Followed Channels" section,
  rows 40px: 32px avatar, name (14px medium), right-aligned viewer count with red live dot.
  Below: "Recommended Channels". Owns its own vertical scroll. Hidden <1024px (drawer).
- **Main:** scrolls independently. Home: categories horizontal card row (16:9 thumbs,
  220px wide), then "Live channels" heading + responsive card grid (min 280px columns).
  Channel card: 16:9 gradient thumbnail, LIVE pill + viewer pill overlaid bottom-left,
  title 2-line clamp, avatar+name+category below.
- **Watch page:** two-column: player column (16:9, max-width none) + chat rail 360px
  full-height sticky. Under player: channel bar (48px avatar, name, Follow ghost button,
  Subscribe accent button), title 20px semibold, category chip, viewer count.
  Tabs row (About / Clips / VODs). Hype meter strip under player. Prediction panel card.
- **Chat rail:** header 48px ("Stream Chat" + viewer count), message list (13px, 20px line
  height, badges inline before username), input pinned bottom with slowmode/sub-only hints.
- **Dashboard:** max-width 1100px, stat cards row (4), two-column forms (Go Live / Edit
  channel), payout estimator card, prediction creator, raid launcher, moderators list.
- **Settings:** max-width 720px single column form.

## Dimensions & density

- Spacing scale 4px base: 4/8/12/16/20/24/32. Compact density: sidebar rows 40px,
  chat lines 20px, card gaps 16px. Header 56px. Avatar sizes 32/40/48.
- Radius: inputs/pills 999px (search) or 8px (buttons 8px), cards 12px, modals 16px.

## Typography

- Geometric/humanist sans stack (Inter-like system stack, no proprietary font).
- Scale: 12 micro-labels (uppercase, tracking wide), 13 chat, 14 body, 16 titles,
  20 watch title, 24 page headings. Weights 400/500/600/700.

## Color (dark-native, lightness-step separation, subtle white-alpha borders)

- bg-app #0b0b0d · bg-rail #101012 · bg-panel #17171a · bg-raised #1f1f23 ·
  bg-hover #26262b · bg-active #2e2e35
- text-primary #f4f4f5 · text-secondary #c9c9d1 · text-muted #8e8e99
- border-subtle rgba(255,255,255,.08)
- accent (brand green) #53fc18 with dark text on it · danger #ff5c5c · warning #ffb020
- LIVE red #eb0400-ish pill. Separation by lightness steps + 1px borders, shadows only
  on menus/modals.

## Iconography

Inline SVG set, 24px grid, 1.8px stroke, rounded caps, currentColor. Sizes 16 inline /
20 nav / 24 header. No emoji as UI icons (emoji only inside chat message content).

## Signature micro-interactions

- Sidebar row hover: one lightness step; live dot pulses subtly.
- Follow button toggles ghost→filled; Subscribe opens tier modal.
- Chat: new messages append; list auto-scrolls only when near bottom.
- Player: hover reveals controls bar; play/pause center toggle.
- Transitions 120–200ms ease-out on opacity/background/transform; reduced-motion respected.

## Responsive

- ≥1024px: full sidebar + chat rail. 768–1023px: icon rail, chat below player.
  <768px: single pane, sidebar hidden (bottom nav links), touch targets ≥40px.
