import { ok, handleError } from "@/lib/errors";
import { sanitizeQuery } from "@/lib/search";
import { searchChannelsAndCategories } from "@/lib/services/channel-service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = sanitizeQuery(url.searchParams.get("q"));
    if (!q) return ok({ channels: [], categories: [] });
    return ok(await searchChannelsAndCategories(q));
  } catch (error) {
    return handleError(error);
  }
}
