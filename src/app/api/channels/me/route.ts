import { ok, handleError, readJson } from "@/lib/errors";
import { updateChannelSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { getOwnChannel, updateOwnChannel } from "@/lib/services/channel-service";
import { notFound } from "@/lib/api-error";

export async function GET() {
  try {
    const session = await requireUser();
    const channel = await getOwnChannel(session.userId);
    if (!channel) throw notFound("Channel not found.");
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireUser();
    const patch = updateChannelSchema.parse(await readJson(request));
    const channel = await updateOwnChannel(session.userId, patch as Record<string, unknown>);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}
