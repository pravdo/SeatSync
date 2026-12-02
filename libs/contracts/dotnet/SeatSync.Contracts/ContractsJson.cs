using System.Text.Json;

namespace SeatSync.Contracts;

/// <summary>Serializer settings every service uses for events.</summary>
public static class ContractsJson
{
    /// <summary>
    /// camelCase like the schemas. Missing required fields and nulls in non-nullable
    /// properties throw instead of silently becoming default values. Unknown fields are
    /// ignored, so consumers keep working when a producer adds a field.
    /// </summary>
    public static JsonSerializerOptions Options { get; } = new(JsonSerializerDefaults.Web)
    {
        RespectRequiredConstructorParameters = true,
        RespectNullableAnnotations = true,
    };
}
