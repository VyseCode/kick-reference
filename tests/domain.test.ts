import { test } from "node:test";
import assert from "node:assert/strict";
import { clampLimit, clampPage, encodeCursor, decodeCursor, cursorFilter } from "../src/lib/pagination";
import { escapeRegex, sanitizeQuery } from "../src/lib/search";
import { parseEmotes, computeBadges, ambientMessages, KNOWN_EMOTES } from "../src/lib/services/chat-service";
import { hypeLevelFromActivity, estimatePayout } from "../src/lib/services/creative-service";
import { avatarColorFor, initials, slugify, publicUser } from "../src/lib/serialize";
import { SUB_TIER_PRICES_MINOR } from "../src/lib/models";

test("clampLimit/clampPage: defaults and ceilings", () => {
  assert.equal(clampLimit(null), 20);
  assert.equal(clampLimit("500"), 100);
  assert.equal(clampLimit("0"), 1);
  assert.equal(clampLimit("-5"), 1);
  assert.equal(clampLimit("abc"), 20);
  assert.equal(clampLimit(7), 7);
  assert.equal(clampPage(null), 1);
  assert.equal(clampPage("999999"), 10000);
  assert.equal(clampPage("3"), 3);
});

test("cursor: round-trip and tamper rejection", () => {
  const c = encodeCursor({ createdAt: "2026-01-01T00:00:00.000Z", id: "507f1f77bcf86cd799439011" });
  const decoded = decodeCursor(c);
  assert.equal(decoded?.id, "507f1f77bcf86cd799439011");
  assert.equal(decodeCursor("!!!not-base64!!!"), null);
  assert.equal(decodeCursor(Buffer.from(JSON.stringify({ createdAt: "bad", id: "x" })).toString("base64url")), null);
  assert.equal(decodeCursor(null), null);
  const filter = cursorFilter(decoded);
  assert.ok("$or" in filter);
  assert.deepEqual(cursorFilter(null), {});
});

test("escapeRegex + sanitizeQuery", () => {
  assert.equal(escapeRegex(".*"), "\\.\\*");
  assert.equal(escapeRegex("a+b?"), "a\\+b\\?");
  assert.equal(sanitizeQuery("  hello world  "), "hello world");
  assert.equal(sanitizeQuery("a"), "");
  assert.equal(sanitizeQuery(null), "");
  assert.equal(sanitizeQuery("x".repeat(150)).length, 100);
});

test("parseEmotes: known emotes only", () => {
  assert.deepEqual(parseEmotes("LETS GOOO :hype:"), ["hype"]);
  assert.deepEqual(parseEmotes(":wave: hi :unknown:"), ["wave"]);
  assert.deepEqual(parseEmotes("no emotes here"), []);
  assert.ok(KNOWN_EMOTES.includes("gg"));
});

test("computeBadges: owner/mod/sub/founder matrix", () => {
  assert.deepEqual(computeBadges({ isOwner: true, isModerator: false, subTier: null, founder: false }), ["OWNER"]);
  assert.deepEqual(computeBadges({ isOwner: false, isModerator: true, subTier: "tier2", founder: true }), ["MOD", "SUB-2", "FOUNDER"]);
  assert.deepEqual(computeBadges({ isOwner: false, isModerator: false, subTier: null, founder: false }), []);
  assert.deepEqual(computeBadges({ isOwner: false, isModerator: false, subTier: "tier1", founder: false }), ["SUB-1"]);
});

test("ambientMessages: deterministic for same slug", () => {
  const a = ambientMessages("nova-plays", 6, 1_700_000_000_000);
  const b = ambientMessages("nova-plays", 6, 1_700_000_000_000);
  assert.deepEqual(a, b);
  assert.equal(a.length, 6);
  assert.ok(a.every((m) => m.simulated === true));
  assert.notDeepEqual(ambientMessages("pixel-pete", 6, 1_700_000_000_000), a);
});

test("hypeLevelFromActivity: thresholds", () => {
  assert.equal(hypeLevelFromActivity({ messagesLast2Min: 0, subsLastHour: 0, viewerCount: 0 }).level, 0);
  assert.equal(hypeLevelFromActivity({ messagesLast2Min: 20, subsLastHour: 0, viewerCount: 0 }).level, 1);
  assert.equal(hypeLevelFromActivity({ messagesLast2Min: 0, subsLastHour: 4, viewerCount: 0 }).level, 2);
  assert.equal(hypeLevelFromActivity({ messagesLast2Min: 100, subsLastHour: 10, viewerCount: 5000 }).level, 5);
  const mid = hypeLevelFromActivity({ messagesLast2Min: 10, subsLastHour: 1, viewerCount: 100 });
  assert.ok(mid.progress >= 0 && mid.progress <= 1);
});

test("estimatePayout: 95% share + follower bonus, integer minor units", () => {
  const p = estimatePayout({ tier1: 10, tier2: 5, tier3: 1 }, 250);
  assert.equal(p.lines[0].grossMinor, 10 * SUB_TIER_PRICES_MINOR.tier1);
  assert.equal(p.lines[0].netMinor, Math.round(10 * SUB_TIER_PRICES_MINOR.tier1 * 0.95));
  assert.equal(p.followerBonusMinor, 200);
  assert.equal(p.totalMinor, p.subsNetMinor + p.followerBonusMinor);
  assert.equal(p.simulated, true);
  const zero = estimatePayout({}, 0);
  assert.equal(zero.totalMinor, 0);
});

test("serialize helpers: avatarColor deterministic, initials, slugify", () => {
  assert.equal(avatarColorFor("nova_fan"), avatarColorFor("nova_fan"));
  assert.ok(["#e11d48", "#ea580c", "#d97706", "#65a30d", "#059669", "#0d9488", "#0891b2", "#2563eb", "#7c3aed", "#c026d3", "#db2777", "#64748b"].includes(avatarColorFor("pixelpete")));
  assert.equal(initials("Nova Fan"), "NF");
  assert.equal(initials("nova"), "NO");
  assert.equal(slugify("Hello World! 2026"), "hello-world-2026");
});

test("publicUser: never leaks passwordHash", () => {
  const u = publicUser({
    _id: "507f1f77bcf86cd799439011" as never,
    username: "nova_fan",
    displayName: "Nova",
    avatarColor: "#fff000",
    bio: "",
    role: "viewer",
    points: 100,
  } as never);
  assert.equal("passwordHash" in u, false);
  assert.equal("email" in u, false);
  assert.equal(u.username, "nova_fan");
});
