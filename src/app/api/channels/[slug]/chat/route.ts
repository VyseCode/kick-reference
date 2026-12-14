import { ok, handleError, readJson } from "@/lib/errors";
import { sendChatSchema } from "@/lib/schemas";
import { requireUser, getSession } from "@/lib/auth";
import { ambientMessages, listChatMessages, sendChatMessage } from "@/lib/services/chat-service";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await ctx.params;
    const url = new URL(request.url);
    const result = await listChatMessages(slug, {
      cursor: url.searchParams.get("cursor"),
      limit: url.searchParams.get("limit"),
    });
    const ambient = url.searchParams.get("ambient") === "1" ? ambientMessages(slug) : [];
    return ok({ ...result, ambient }, 200, result.nextCursor ? { nextCursor: result.nextCursor } : undefined);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  try {
    const session = await requireUser();
    const { slug } = await ctx.params;
    const input = sendChatSchema.parse(await readJson(request));
    const message = await sendChatMessage(session.userId, slug, input.body);
    return ok({ message }, 201);
  } catch (error) {
    return handleError(error);
  }
}
