import { ok, handleError } from "@/lib/errors";
import { idSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { getNotification } from "@/lib/services/notification-service";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser();
    const { id } = await ctx.params;
    idSchema.parse(id);
    return ok({ notification: await getNotification(session.userId, id) });
  } catch (error) {
    return handleError(error);
  }
}
