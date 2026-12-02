import { readFileSync } from "node:fs";
import path from "node:path";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import type { EventPublishedV1Event } from "./index";

const root = path.resolve(import.meta.dirname, "..");
const readJson = (rel: string): unknown => JSON.parse(readFileSync(path.join(root, rel), "utf8"));

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
const envelopeIsValid = ajv.compile(readJson("schemas/envelope.v1.json") as object);
const payloadIsValid = ajv.compile(readJson("schemas/catalog/event-published.v1.json") as object);

/** Valid = the envelope and the payload both match their schemas. */
function isValidEventPublished(event: unknown): boolean {
  return envelopeIsValid(event) && payloadIsValid((event as { data: unknown }).data);
}

// Written against the generated TypeScript type, so the compiler checks its shape.
const typedEvent: EventPublishedV1Event = {
  id: "4f6c2a1e-9b7d-4c3a-8e21-5d0f7a9b3c11",
  type: "catalog.EventPublished",
  version: 1,
  occurredAt: "2026-12-01T18:30:00Z",
  correlationId: "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d",
  source: "catalog",
  data: {
    eventId: "7d9e8f10-1a2b-4c3d-9e4f-5a6b7c8d9e0f",
    organizerId: "0c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f",
    title: "Sofia Jazz Night",
    startsAt: "2026-12-19T20:00:00+02:00",
    venue: { venueId: "b3c4d5e6-f7a8-4b9c-8d0e-1f2a3b4c5d6e", name: "Studio 5", city: "Sofia" },
    currency: "EUR",
    priceTiers: [
      { tierId: "standard", name: "Standard", priceMinor: 2500 },
      { tierId: "vip", name: "VIP", priceMinor: 4500 },
    ],
    seatCount: 120,
  },
};

describe("catalog.EventPublished v1", () => {
  const fixture = readJson("fixtures/catalog/event-published.v1.json");

  it("the shared fixture matches the schemas", () => {
    expect(isValidEventPublished(fixture)).toBe(true);
  });

  it("a value of the generated TypeScript type matches the schemas and the fixture", () => {
    expect(isValidEventPublished(typedEvent)).toBe(true);
    expect(typedEvent).toEqual(fixture);
  });

  it.each([
    ["a missing required field", { ...typedEvent.data, seatCount: undefined }],
    [
      "a price that is not whole cents",
      { ...typedEvent.data, priceTiers: [{ tierId: "vip", name: "VIP", priceMinor: 25.5 }] },
    ],
    ["no price tiers", { ...typedEvent.data, priceTiers: [] }],
    ["an unknown field", { ...typedEvent.data, discount: 10 }],
    ["a malformed currency", { ...typedEvent.data, currency: "euro" }],
  ])("rejects %s in the payload", (_, data) => {
    expect(isValidEventPublished({ ...typedEvent, data: JSON.parse(JSON.stringify(data)) })).toBe(
      false,
    );
  });

  it.each([
    ["a non-uuid id", { id: "123" }],
    ["an unknown source", { source: "billing" }],
    ["a malformed type", { type: "EventPublished" }],
  ])("rejects %s in the envelope", (_, override) => {
    expect(isValidEventPublished({ ...typedEvent, ...override })).toBe(false);
  });
});
