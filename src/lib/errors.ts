import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "@/lib/api-error";

export { ApiError } from "@/lib/api-error";
export * from "@/lib/api-error";

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>) {
  return NextResponse.json(
    meta ? { ok: true, data, meta } : { ok: true, data },
    { status },
  );
}

export function fail(code: string, message: string, status: number, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
}

export function handleError(error: unknown) {
  if (error instanceof ApiError) {
    return fail(error.code, error.message, error.status, error.details);
  }
  if (error instanceof ZodError) {
    return fail("bad_request", error.issues[0]?.message ?? "Invalid input.", 400, error.issues);
  }
  if (error && typeof error === "object" && "code" in error && (error as { code: unknown }).code === 11000) {
    return fail("conflict", "That value is already in use.", 409);
  }
  if (error && typeof error === "object" && "name" in error) {
    const name = (error as { name: unknown }).name;
    if (name === "ValidationError" || name === "CastError") {
      return fail("bad_request", "The record did not pass validation.", 400);
    }
    if (name === "MongoServerSelectionError" || name === "MongooseServerSelectionError") {
      return fail("service_unavailable", "Database is unavailable. Please try again shortly.", 503);
    }
  }
  console.error("[api] unexpected error:", error);
  return fail("internal_error", "Something went wrong. Please try again.", 500);
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("bad_request", "Request body must be valid JSON.", 400);
  }
}
