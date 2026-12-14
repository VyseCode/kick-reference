import { ok, handleError, readJson } from "@/lib/errors";
import { createClipSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { createClip, listClips } from "@/lib/services/media-service";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const url = new URL(request.url);
    return ok({ clips: await listClips(slug, url.searchParams.get("limit")) });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = createClipSchema.parse(await readJson(request));
    return ok({ clip: await createClip(session.userId, slug, input) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
