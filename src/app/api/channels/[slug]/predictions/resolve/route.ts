import { ok, handleError, readJson } from "@/lib/errors";
import { resolvePredictionSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { resolvePrediction } from "@/lib/services/creative-service";

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = resolvePredictionSchema.parse(await readJson(request));
    return ok(await resolvePrediction(session.userId, slug, input.winningOptionIndex));
  } catch (error) {
    return handleError(error);
  }
}
