import { ok, handleError, readJson } from "@/lib/errors";
import { createPredictionSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { createPrediction, getActivePrediction, listPredictions } from "@/lib/services/creative-service";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const [active, predictions] = await Promise.all([getActivePrediction(slug), listPredictions(slug)]);
    return ok({ active, predictions });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = createPredictionSchema.parse(await readJson(request));
    return ok({ prediction: await createPrediction(session.userId, slug, input) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
