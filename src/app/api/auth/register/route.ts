import { cookies } from "next/headers";
import { ok, handleError, readJson } from "@/lib/errors";
import { registerSchema } from "@/lib/schemas";
import { registerUser } from "@/lib/services/auth-service";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const input = registerSchema.parse(await readJson(request));
    const user = await registerUser(input);
    const token = await signSession({ userId: String(user.id), email: input.email });
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
    return ok({ user }, 201);
  } catch (error) {
    return handleError(error);
  }
}
