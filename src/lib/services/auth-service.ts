import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { avatarColorFor, publicUser } from "@/lib/serialize";
import { badRequest, conflict, unauthorized } from "@/lib/api-error";
import { emit } from "@/lib/domain";
import type { loginSchema, registerSchema } from "@/lib/schemas";
import type { z } from "zod";

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;

export async function registerUser(input: RegisterInput) {
  await connectDB();
  const existing = await User.findOne({
    $or: [{ email: input.email }, { username: input.username }],
  })
    .select("_id email username")
    .lean();
  if (existing) {
    const field = (existing as { email?: string }).email === input.email ? "email" : "username";
    throw conflict(`That ${field} is already taken.`);
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    email: input.email,
    username: input.username,
    displayName: input.displayName,
    passwordHash,
    avatarColor: avatarColorFor(input.username),
    role: input.role,
    points: 1000,
  });
  emit("user.registered", "User", String(user._id));
  return publicUser(user.toObject() as never);
}

export async function loginUser(input: LoginInput) {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select("+passwordHash").lean();
  if (!user) throw unauthorized("Invalid email or password.");
  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) throw unauthorized("Invalid email or password.");
  return { user: publicUser(user as never), userId: String(user._id), email: user.email };
}

export async function updateProfile(userId: string, patch: Record<string, unknown>) {
  await connectDB();
  const user = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true, runValidators: true })
    .select("-passwordHash")
    .lean();
  if (!user) throw unauthorized();
  emit("user.updated", "User", userId);
  return publicUser(user as never);
}
