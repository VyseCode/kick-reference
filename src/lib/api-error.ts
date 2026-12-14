export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 400,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new ApiError("bad_request", message, 400, details);
export const unauthorized = (message = "You must be signed in to do that.") =>
  new ApiError("unauthorized", message, 401);
export const forbidden = (message = "You do not have permission to do that.") =>
  new ApiError("forbidden", message, 403);
export const notFound = (message = "Not found.") =>
  new ApiError("not_found", message, 404);
export const conflict = (message: string) =>
  new ApiError("conflict", message, 409);
export const rateLimited = (message: string) =>
  new ApiError("rate_limited", message, 429);
