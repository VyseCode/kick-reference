import { ok, handleError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { lockPrediction } from "@/lib/services/creative-service";

export async function POST(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    return ok({ prediction: await lockPrediction(session.userId, slug) });
  } catch (error) {
    return handleError(error);
  }
}
