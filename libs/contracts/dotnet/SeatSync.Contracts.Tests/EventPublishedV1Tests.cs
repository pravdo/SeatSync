using System.Text.Json;
using NJsonSchema;
using SeatSync.Contracts.Catalog;

namespace SeatSync.Contracts.Tests;

public class EventPublishedV1Tests
{
    private static readonly string Root = AppContext.BaseDirectory;
    private static readonly string FixtureJson =
        File.ReadAllText(Path.Combine(Root, "fixtures", "catalog", "event-published.v1.json"));

    [Fact]
    public void TheSharedFixtureDeserializesIntoTheGeneratedRecords()
    {
        var evt = JsonSerializer.Deserialize<EventEnvelope<EventPublishedV1>>(FixtureJson, ContractsJson.Options)!;

        Assert.Equal("catalog.EventPublished", evt.Type);
        Assert.Equal(1, evt.Version);
        Assert.Equal(Guid.Parse("7d9e8f10-1a2b-4c3d-9e4f-5a6b7c8d9e0f"), evt.Data.EventId);
        Assert.Equal(new DateTimeOffset(2026, 12, 19, 20, 0, 0, TimeSpan.FromHours(2)), evt.Data.StartsAt);
        Assert.Equal("Sofia", evt.Data.Venue.City);
        Assert.Equal([2500, 4500], evt.Data.PriceTiers.Select(t => t.PriceMinor));
    }

    [Fact]
    public async Task AnEventWrittenInCSharpMatchesTheSchemas()
    {
        var evt = new EventEnvelope<EventPublishedV1>(
            Id: Guid.NewGuid(),
            Type: "catalog.EventPublished",
            Version: 1,
            OccurredAt: DateTimeOffset.UtcNow,
            CorrelationId: Guid.NewGuid(),
            Source: "catalog",
            Data: new EventPublishedV1(
                currency: "EUR",
                eventId: Guid.NewGuid(),
                organizerId: Guid.NewGuid(),
                priceTiers: [new EventPublishedPriceTier(name: "VIP", priceMinor: 4500, tierId: "vip")],
                seatCount: 50,
                startsAt: DateTimeOffset.UtcNow.AddDays(7),
                title: "Conference",
                venue: new EventPublishedVenue(city: "Sofia", name: "Hall 1", venueId: Guid.NewGuid())));

        var json = JsonSerializer.Serialize(evt, ContractsJson.Options);

        Assert.Empty(await ValidateAsync(json));
    }

    [Fact]
    public async Task TheFixtureSurvivesARoundTripThroughCSharp()
    {
        var evt = JsonSerializer.Deserialize<EventEnvelope<EventPublishedV1>>(FixtureJson, ContractsJson.Options);
        var json = JsonSerializer.Serialize(evt, ContractsJson.Options);
        var again = JsonSerializer.Serialize(
            JsonSerializer.Deserialize<EventEnvelope<EventPublishedV1>>(json, ContractsJson.Options),
            ContractsJson.Options);

        Assert.Empty(await ValidateAsync(json));
        Assert.Equal(json, again);
    }

    [Fact]
    public void AMissingRequiredFieldFailsInsteadOfDefaulting()
    {
        var withoutEventId = FixtureJson.Replace("\"eventId\": \"7d9e8f10-1a2b-4c3d-9e4f-5a6b7c8d9e0f\",", "", StringComparison.Ordinal);
        Assert.NotEqual(FixtureJson, withoutEventId);

        Assert.Throws<JsonException>(
            () => JsonSerializer.Deserialize<EventEnvelope<EventPublishedV1>>(withoutEventId, ContractsJson.Options));
    }

    [Fact]
    public void AnUnknownFieldIsIgnoredSoProducersCanAddFields()
    {
        var withExtra = FixtureJson.Replace("\"seatCount\": 120", "\"seatCount\": 120, \"discount\": 10", StringComparison.Ordinal);

        var evt = JsonSerializer.Deserialize<EventEnvelope<EventPublishedV1>>(withExtra, ContractsJson.Options)!;

        Assert.Equal(120, evt.Data.SeatCount);
    }

    /// <summary>Validates the envelope, then the payload, against the shared schemas.</summary>
    private static async Task<IReadOnlyList<string>> ValidateAsync(string json)
    {
        var envelope = await JsonSchema.FromFileAsync(Path.Combine(Root, "schemas", "envelope.v1.json"));
        var payload = await JsonSchema.FromFileAsync(Path.Combine(Root, "schemas", "catalog", "event-published.v1.json"));
        var data = JsonDocument.Parse(json).RootElement.GetProperty("data").GetRawText();

        return [.. envelope.Validate(json).Concat(payload.Validate(data)).Select(e => e.ToString())];
    }
}
