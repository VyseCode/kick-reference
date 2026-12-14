import { ok, handleError } from "@/lib/errors";
import { getCategory } from "@/lib/services/category-service";

export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    return ok(await getCategory(slug));
  } catch (error) {
    return handleError(error);
  }
}
