import { ok, handleError } from "@/lib/errors";
import { listLiveChannels } from "@/lib/services/channel-service";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const url = new URL(request.url);
    return ok({ channels: await listLiveChannels(url.searchParams.get("limit"), slug) });
  } catch (error) {
    return handleError(error);
  }
}
