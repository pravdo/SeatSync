var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

// Same prefix locally and behind API Gateway: /payments/...
var api = app.MapGroup("/payments");
api.MapGet("/health", () => TypedResults.Ok(new { status = "ok", service = "payments" }));

app.Run();

// Lets WebApplicationFactory<Program> find the entry point in tests.
public partial class Program;
