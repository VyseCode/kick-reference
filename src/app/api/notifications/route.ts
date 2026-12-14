import { ok, handleError, readJson } from "@/lib/errors";
import { markNotificationsSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { listNotifications, markNotificationsRead } from "@/lib/services/notification-service";

export async function GET(request: Request) {
  try {
    const session = await requireUser();
    const url = new URL(request.url);
    const result = await listNotifications(session.userId, {
      cursor: url.searchParams.get("cursor"),
      limit: url.searchParams.get("limit"),
    });
    return ok(result, 200, result.nextCursor ? { nextCursor: result.nextCursor } : undefined);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const input = markNotificationsSchema.parse(await readJson(request));
    return ok(await markNotificationsRead(session.userId, input));
  } catch (error) {
    return handleError(error);
  }
}
