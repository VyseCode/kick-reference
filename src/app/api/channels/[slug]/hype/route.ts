import { ok, handleError } from "@/lib/errors";
import { getHype } from "@/lib/services/creative-service";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    return ok({ hype: await getHype(slug) });
  } catch (error) {
    return handleError(error);
  }
}
