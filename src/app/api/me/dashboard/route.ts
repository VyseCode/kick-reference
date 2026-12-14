import { ok, handleError } from "@/lib/errors";
import { requireUser } from "@/lib/auth";
import { getDashboard } from "@/lib/services/creative-service";

export async function GET() {
  try {
    const session = await requireUser();
    return ok(await getDashboard(session.userId));
  } catch (error) {
    return handleError(error);
  }
}
