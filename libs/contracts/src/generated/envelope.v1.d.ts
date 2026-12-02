// Generated from libs/contracts/schemas by `nx run contracts:generate`. Do not edit.

/**
 * Wrapper shared by every domain event. The payload in `data` is described by the schema for `type` + `version`.
 */
export interface EventEnvelope {
  /**
   * Unique per event. Consumers use it to ignore duplicate deliveries.
   */
  id: string;
  /**
   * <context>.<EventName>, e.g. catalog.EventPublished.
   */
  type: string;
  /**
   * Payload schema version. A breaking change adds a new version.
   */
  version: number;
  occurredAt: string;
  /**
   * Flows from the originating HTTP request through every event it causes.
   */
  correlationId: string;
  /**
   * The service that published the event.
   */
  source: "catalog" | "booking" | "payments" | "tickets" | "analytics";
  /**
   * The payload, validated separately against the schema for this type and version.
   */
  data: {
    [k: string]: unknown;
  };
}
