import { ok, handleError } from "@/lib/errors";
import { listCategories } from "@/lib/services/category-service";

export async function GET() {
  try {
    return ok({ categories: await listCategories() });
  } catch (error) {
    return handleError(error);
  }
}
