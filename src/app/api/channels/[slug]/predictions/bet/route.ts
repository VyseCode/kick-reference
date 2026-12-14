import { ok, handleError, readJson } from "@/lib/errors";
import { placeBetSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { placeBet } from "@/lib/services/creative-service";

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = placeBetSchema.parse(await readJson(request));
    return ok(await placeBet(session.userId, slug, input), 201);
  } catch (error) {
    return handleError(error);
  }
}
