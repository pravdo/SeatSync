namespace SeatSync.Contracts;

/// <summary>
/// The wrapper shared by every domain event (schemas/envelope.v1.json).
/// </summary>
public sealed record EventEnvelope<TData>(
    Guid Id,
    string Type,
    int Version,
    DateTimeOffset OccurredAt,
    Guid CorrelationId,
    string Source,
    TData Data);
