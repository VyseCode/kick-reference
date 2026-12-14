import { ok, handleError, readJson } from "@/lib/errors";
import { subscribeSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { subscribe, unsubscribe } from "@/lib/services/subscription-service";

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = subscribeSchema.parse(await readJson(request));
    return ok(await subscribe(session.userId, slug, input.tier), 201);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    return ok(await unsubscribe(session.userId, slug));
  } catch (error) {
    return handleError(error);
  }
}
