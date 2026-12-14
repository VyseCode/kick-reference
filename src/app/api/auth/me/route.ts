import { ok, handleError } from "@/lib/errors";
import { getSession } from "@/lib/auth";
import { loadUserById } from "@/lib/domain";
import { publicUser } from "@/lib/serialize";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return ok({ user: null });
    const user = await loadUserById(session.userId);
    if (!user) return ok({ user: null });
    return ok({ user: publicUser(user as never) });
  } catch (error) {
    return handleError(error);
  }
}
