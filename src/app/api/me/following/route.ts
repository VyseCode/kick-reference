import { ok, handleError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { listFollowing } from "@/lib/services/channel-service";

export async function GET() {
  try {
    const session = await requireUser();
    return ok({ channels: await listFollowing(session.userId) });
  } catch (error) {
    return handleError(error);
  }
}
