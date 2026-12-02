// Generated from libs/contracts/schemas by `nx run contracts:generate`. Do not edit.

/**
 * An organizer published an event; its seats are now on sale.
 */
export interface EventPublishedV1 {
  eventId: string;
  /**
   * Cognito user id (sub) of the organizer.
   */
  organizerId: string;
  title: string;
  startsAt: string;
  venue: EventPublishedVenue;
  /**
   * ISO 4217 code, e.g. EUR.
   */
  currency: string;
  /**
   * @minItems 1
   */
  priceTiers: [EventPublishedPriceTier, ...EventPublishedPriceTier[]];
  seatCount: number;
}
export interface EventPublishedVenue {
  venueId: string;
  name: string;
  city: string;
}
export interface EventPublishedPriceTier {
  /**
   * Stable slug used in seat layouts, e.g. vip.
   */
  tierId: string;
  name: string;
  /**
   * Price in minor units (cents), so money is never a floating-point number.
   */
  priceMinor: number;
}
