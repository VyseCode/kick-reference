import { ok, handleError, readJson } from "@/lib/errors";
import { createChannelSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { createChannel, listChannels, listLiveChannels } from "@/lib/services/channel-service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const live = url.searchParams.get("live");
    const category = url.searchParams.get("category");
    const limit = url.searchParams.get("limit");
    const channels = live === "true"
      ? await listLiveChannels(limit, category)
      : await listChannels(limit);
    return ok({ channels });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const input = createChannelSchema.parse(await readJson(request));
    const channel = await createChannel(session.userId, input);
    return ok({ channel }, 201);
  } catch (error) {
    return handleError(error);
  }
}
