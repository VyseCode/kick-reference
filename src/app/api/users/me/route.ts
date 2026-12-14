import { ok, handleError, readJson } from "@/lib/errors";
import { updateProfileSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { updateProfile } from "@/lib/services/auth-service";

export async function PATCH(request: Request) {
  try {
    const session = await requireUser();
    const patch = updateProfileSchema.parse(await readJson(request));
    const user = await updateProfile(session.userId, patch as Record<string, unknown>);
    return ok({ user });
  } catch (error) {
    return handleError(error);
  }
}
