import { z } from "zod";

export const idSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id.");
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug may contain lowercase letters, numbers and hyphens.")
  .min(3)
  .max(40);

const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password is too long.");

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,24}$/, "Username must be 3–24 characters: lowercase letters, numbers, underscores."),
    displayName: z.string().trim().min(1, "Display name is required.").max(40),
    password: passwordSchema,
    role: z.enum(["viewer", "streamer"]).default("viewer"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    password: z.string().min(1, "Password is required.").max(72),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    displayName: z.string().trim().min(1).max(40).optional(),
    bio: z.string().trim().max(300).optional(),
    avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Avatar color must be a hex color.").optional(),
    notifyGoLive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });

export const createChannelSchema = z
  .object({
    slug: slugSchema,
    title: z.string().trim().min(1, "Title is required.").max(120),
    description: z.string().trim().max(1000).default(""),
    categorySlug: z.string().trim().max(60).default(""),
    gradient: z.string().trim().max(80).default("from-emerald-500 to-teal-400"),
  })
  .strict();

export const updateChannelSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    categorySlug: z.string().trim().max(60).optional(),
    gradient: z.string().trim().max(80).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });

export const goLiveSchema = z
  .object({
    title: z.string().trim().min(1, "Stream title is required.").max(120),
    categorySlug: z.string().trim().max(60).default(""),
  })
  .strict();

export const chatModeSchema = z
  .object({
    slowmodeSeconds: z.number().int().min(0).max(120).optional(),
    subscriberOnlyChat: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update." });

export const sendChatSchema = z
  .object({
    body: z.string().trim().min(1, "Message cannot be empty.").max(500, "Message is too long (max 500)."),
  })
  .strict();

export const subscribeSchema = z
  .object({
    tier: z.enum(["tier1", "tier2", "tier3"]),
  })
  .strict();

export const createClipSchema = z
  .object({
    title: z.string().trim().min(1, "Clip title is required.").max(120),
    durationSeconds: z.number().int().min(5).max(120).default(30),
  })
  .strict();

export const createPredictionSchema = z
  .object({
    question: z.string().trim().min(3, "Question is too short.").max(160),
    options: z
      .array(z.string().trim().min(1).max(60))
      .length(2, "A prediction needs exactly two options."),
  })
  .strict();

export const placeBetSchema = z
  .object({
    optionIndex: z.number().int().min(0).max(1),
    points: z.number().int().min(1).max(100000),
  })
  .strict();

export const resolvePredictionSchema = z
  .object({
    winningOptionIndex: z.number().int().min(0).max(1),
  })
  .strict();

export const raidSchema = z
  .object({
    targetSlug: slugSchema,
  })
  .strict();

export const addModeratorSchema = z
  .object({
    username: z.string().trim().toLowerCase().min(3).max(24),
  })
  .strict();

export const markNotificationsSchema = z
  .object({
    ids: z.array(idSchema).max(100).optional(),
    all: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.all === true || (v.ids !== undefined && v.ids.length > 0), {
    message: "Provide ids or all:true.",
  });
