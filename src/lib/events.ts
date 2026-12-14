export type DomainEvent = {
  type: string;
  entity?: string;
  entityId?: string;
  version?: number;
  occurredAt: string;
  clientMutationId?: string;
  payload?: Record<string, unknown>;
};

/**
 * Event seam: currently a logged no-op. A realtime gateway (SSE/WebSocket)
 * can subscribe here later without touching services or routes.
 */
export function publish(event: Omit<DomainEvent, "occurredAt"> & { occurredAt?: string }): void {
  const full: DomainEvent = { ...event, occurredAt: event.occurredAt ?? new Date().toISOString() };
  if (process.env.EVENT_LOG === "1") {
    console.debug("[event]", JSON.stringify(full));
  }
}
