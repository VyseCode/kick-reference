import { ok, handleError, readJson } from "@/lib/errors";
import { goLiveSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { endStream, goLive } from "@/lib/services/channel-service";

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const input = goLiveSchema.parse(await readJson(request));
    const channel = await goLive(session.userId, input);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE() {
  try {
    const session = await requireUser();
    const channel = await endStream(session.userId);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}
