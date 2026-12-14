import { ok, handleError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { listMySubscriptions } from "@/lib/services/subscription-service";

export async function GET() {
  try {
    const session = await requireUser();
    return ok({ subscriptions: await listMySubscriptions(session.userId) });
  } catch (error) {
    return handleError(error);
  }
}
