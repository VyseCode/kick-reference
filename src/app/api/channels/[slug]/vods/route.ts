import { ok, handleError } from "@/lib/errors";
import { listVods } from "@/lib/services/media-service";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const url = new URL(request.url);
    return ok({ vods: await listVods(slug, url.searchParams.get("limit")) });
  } catch (error) {
    return handleError(error);
  }
}
