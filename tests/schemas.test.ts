import { test } from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema, loginSchema, updateProfileSchema, createChannelSchema, updateChannelSchema,
  goLiveSchema, chatModeSchema, sendChatSchema, subscribeSchema, createClipSchema,
  createPredictionSchema, placeBetSchema, resolvePredictionSchema, raidSchema, addModeratorSchema,
  markNotificationsSchema, slugSchema,
} from "../src/lib/schemas";

test("register: valid payload normalizes email/username", () => {
  const out = registerSchema.parse({
    email: "  User@Example.TEST ",
    username: "Nova_Fan",
    displayName: "Nova",
    password: "Demo1234!",
    role: "streamer",
  });
  assert.equal(out.email, "user@example.test");
  assert.equal(out.username, "nova_fan");
  assert.equal(out.role, "streamer");
});

test("register: defaults role to viewer", () => {
  const out = registerSchema.parse({ email: "a@b.test", username: "abc", displayName: "A", password: "12345678" });
  assert.equal(out.role, "viewer");
});

test("register: rejects weak password, bad username, unknown fields", () => {
  assert.throws(() => registerSchema.parse({ email: "a@b.test", username: "abc", displayName: "A", password: "short" }));
  assert.throws(() => registerSchema.parse({ email: "a@b.test", username: "ab", displayName: "A", password: "12345678" }));
  assert.throws(() => registerSchema.parse({ email: "a@b.test", username: "abc", displayName: "A", password: "12345678", admin: true }));
  assert.throws(() => registerSchema.parse({ email: "not-an-email", username: "abc", displayName: "A", password: "12345678" }));
});

test("login: valid + rejects unknown fields", () => {
  assert.equal(loginSchema.parse({ email: "A@B.TEST", password: "x" }).email, "a@b.test");
  assert.throws(() => loginSchema.parse({ email: "a@b.test", password: "x", userId: "1" }));
});

test("updateProfile: empty PATCH rejected, locked fields rejected", () => {
  assert.throws(() => updateProfileSchema.parse({}));
  assert.throws(() => updateProfileSchema.parse({ role: "streamer" }));
  assert.throws(() => updateProfileSchema.parse({ points: 9999 }));
  assert.equal(updateProfileSchema.parse({ bio: "hi" }).bio, "hi");
  assert.throws(() => updateProfileSchema.parse({ avatarColor: "red" }));
});

test("slug: valid and invalid shapes", () => {
  assert.equal(slugSchema.parse("Nova-Plays"), "nova-plays");
  assert.throws(() => slugSchema.parse("ab"));
  assert.throws(() => slugSchema.parse("-bad-"));
  assert.throws(() => slugSchema.parse("has space"));
});

test("createChannel: defaults + slug conflict shape", () => {
  const out = createChannelSchema.parse({ slug: "my-channel", title: "Hello" });
  assert.equal(out.description, "");
  assert.equal(out.categorySlug, "");
  assert.throws(() => createChannelSchema.parse({ slug: "my-channel", title: "Hello", ownerId: "x" }));
});

test("updateChannel: empty + locked fields rejected", () => {
  assert.throws(() => updateChannelSchema.parse({}));
  assert.throws(() => updateChannelSchema.parse({ isLive: true }));
  assert.throws(() => updateChannelSchema.parse({ viewerCount: 5 }));
  assert.equal(updateChannelSchema.parse({ title: "New" }).title, "New");
});

test("goLive/chatMode: bounds", () => {
  assert.equal(goLiveSchema.parse({ title: "Live!" }).categorySlug, "");
  assert.throws(() => chatModeSchema.parse({}));
  assert.throws(() => chatModeSchema.parse({ slowmodeSeconds: 121 }));
  assert.throws(() => chatModeSchema.parse({ slowmodeSeconds: -1 }));
  assert.equal(chatModeSchema.parse({ slowmodeSeconds: 120 }).slowmodeSeconds, 120);
});

test("sendChat: trim + length bounds", () => {
  assert.equal(sendChatSchema.parse({ body: "  hi  " }).body, "hi");
  assert.throws(() => sendChatSchema.parse({ body: "   " }));
  assert.throws(() => sendChatSchema.parse({ body: "x".repeat(501) }));
  assert.equal(sendChatSchema.parse({ body: "x".repeat(500) }).body.length, 500);
});

test("subscribe/clip: enums and bounds", () => {
  assert.equal(subscribeSchema.parse({ tier: "tier2" }).tier, "tier2");
  assert.throws(() => subscribeSchema.parse({ tier: "tier9" }));
  assert.equal(createClipSchema.parse({ title: "Moment" }).durationSeconds, 30);
  assert.throws(() => createClipSchema.parse({ title: "Moment", durationSeconds: 4 }));
  assert.throws(() => createClipSchema.parse({ title: "Moment", durationSeconds: 121 }));
});

test("prediction/bet/resolve: shapes", () => {
  assert.deepEqual(createPredictionSchema.parse({ question: "Who wins?", options: ["A", "B"] }).options, ["A", "B"]);
  assert.throws(() => createPredictionSchema.parse({ question: "Who wins?", options: ["A"] }));
  assert.throws(() => createPredictionSchema.parse({ question: "Who wins?", options: ["A", "B", "C"] }));
  assert.throws(() => placeBetSchema.parse({ optionIndex: 2, points: 10 }));
  assert.throws(() => placeBetSchema.parse({ optionIndex: 0, points: 0 }));
  assert.equal(resolvePredictionSchema.parse({ winningOptionIndex: 1 }).winningOptionIndex, 1);
});

test("raid/moderator/notifications: shapes", () => {
  assert.equal(raidSchema.parse({ targetSlug: "Nova-Plays" }).targetSlug, "nova-plays");
  assert.equal(addModeratorSchema.parse({ username: "  PixelPete " }).username, "pixelpete");
  assert.throws(() => markNotificationsSchema.parse({}));
  assert.equal(markNotificationsSchema.parse({ all: true }).all, true);
  assert.throws(() => markNotificationsSchema.parse({ ids: ["not-an-id"] }));
});
