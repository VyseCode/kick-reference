import { connectDB } from "@/lib/db";
import { ok, handleError } from "@/lib/errors";

export async function GET() {
  try {
    await connectDB();
    return ok({ status: "ok", db: "connected" });
  } catch (error) {
    return handleError(error);
  }
}
