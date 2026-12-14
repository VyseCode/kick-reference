import { ok, handleError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { followChannel, unfollowChannel } from "@/lib/services/channel-service";

export async function POST(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    return ok(await followChannel(session.userId, slug));
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    return ok(await unfollowChannel(session.userId, slug));
  } catch (error) {
    return handleError(error);
  }
}
