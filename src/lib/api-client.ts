export type ApiEnvelope<T> = { ok: true; data: T; meta?: Record<string, unknown> } | { ok: false; error: { code: string; message: string; details?: unknown } };

export class ClientApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ClientApiError";
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as ApiEnvelope<T> | null;
  if (!res.ok || !envelope || envelope.ok === false) {
    const err = envelope && envelope.ok === false ? envelope.error : null;
    throw new ClientApiError(err?.code ?? "request_failed", err?.message ?? `Request failed (${res.status}).`, res.status);
  }
  return envelope.data;
}

export const api = {
  get: <T>(path: string) => apiFetch<T>(path),
  post: <T>(path: string, payload?: unknown) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(payload ?? {}) }),
  patch: <T>(path: string, payload: unknown) =>
    apiFetch<T>(path, { method: "PATCH", body: JSON.stringify(payload) }),
  delete: <T>(path: string, payload?: unknown) =>
    apiFetch<T>(path, { method: "DELETE", body: payload === undefined ? undefined : JSON.stringify(payload) }),
};
