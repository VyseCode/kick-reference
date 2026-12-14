import { ok, handleError, readJson } from "@/lib/errors";
import { addModeratorSchema } from "@/lib/schemas";
import { requireUser } from "@/lib/auth";
import { addModerator, removeModerator } from "@/lib/services/channel-service";

export async function POST(request: Request) {
  try {
    const session = await requireUser();
    const input = addModeratorSchema.parse(await readJson(request));
    const channel = await addModerator(session.userId, input.username);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireUser();
    const input = addModeratorSchema.parse(await readJson(request));
    const channel = await removeModerator(session.userId, input.username);
    return ok({ channel });
  } catch (error) {
    return handleError(error);
  }
}
