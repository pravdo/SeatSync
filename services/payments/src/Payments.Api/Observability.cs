using System.Text.RegularExpressions;
using Serilog;
using Serilog.Context;
using Serilog.Events;
using Serilog.Formatting.Compact;

namespace Payments.Api;

internal static partial class Observability
{
    private const string CorrelationHeader = "x-correlation-id";

    // Reuse the caller's ID only if it is short and plain, so it can't break or forge log lines.
    [GeneratedRegex(@"^[A-Za-z0-9_.-]{1,128}$")]
    private static partial Regex SafeId();

    public static void AddJsonLogging(this WebApplicationBuilder builder) =>
        builder.Services.AddSerilog(log => log
            .MinimumLevel.Information()
            .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
            .Enrich.FromLogContext()
            .Enrich.WithProperty("service", "payments")
            .WriteTo.Console(new RenderedCompactJsonFormatter()));

    public static void UseCorrelationAndRequestLogging(this WebApplication app)
    {
        app.Use(async (context, next) =>
        {
            string? incoming = context.Request.Headers[CorrelationHeader];
            var correlationId = incoming is not null && SafeId().IsMatch(incoming) ? incoming : Guid.NewGuid().ToString();
            context.TraceIdentifier = correlationId; // ProblemDetails reads it from here
            context.Response.Headers[CorrelationHeader] = correlationId;
            using (LogContext.PushProperty("correlationId", correlationId))
            {
                await next(context);
            }
        });
        app.UseSerilogRequestLogging(options =>
            options.MessageTemplate = "request completed {RequestMethod} {RequestPath} {StatusCode} in {Elapsed:0} ms");
    }
}
