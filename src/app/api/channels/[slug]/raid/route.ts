import { ok, handleError, readJson } from "@/lib/errors";
import { raidSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { raidChannel } from "@/lib/services/creative-service";

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = raidSchema.parse(await readJson(request));
    return ok(await raidChannel(session.userId, slug, input.targetSlug), 201);
  } catch (error) {
    return handleError(error);
  }
}
