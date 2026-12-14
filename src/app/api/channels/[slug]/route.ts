import { ok, handleError } from "@/lib/errors";
import { getSession } from "@/lib/auth";
import { getChannelDetail } from "@/lib/services/channel-service";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const session = await getSession();
    const channel = await getChannelDetail(slug, session?.userId ?? null);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}
