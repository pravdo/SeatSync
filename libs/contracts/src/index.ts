import type { EventEnvelope } from "./generated/envelope.v1";
import type { EventPublishedV1 } from "./generated/event-published.v1";

export type * from "./generated/envelope.v1";
export type * from "./generated/event-published.v1";

/** The shared envelope narrowed to one event's type, version and payload. */
export type DomainEvent<TType extends string, TVersion extends number, TData> = Omit<
  EventEnvelope,
  "type" | "version" | "data"
> & {
  type: TType;
  version: TVersion;
  data: TData;
};

export type EventPublishedV1Event = DomainEvent<"catalog.EventPublished", 1, EventPublishedV1>;
