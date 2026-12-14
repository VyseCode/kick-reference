import { ok, handleError, readJson } from "@/lib/errors";
import { chatModeSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { setChatMode } from "@/lib/services/channel-service";

export async function PATCH(request: Request) {
  try {
    const session = await requireUser();
    const patch = chatModeSchema.parse(await readJson(request));
    const channel = await setChatMode(session.userId, patch);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}
