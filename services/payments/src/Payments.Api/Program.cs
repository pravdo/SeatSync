var builder = WebApplication.CreateBuilder(args);

// On AWS Lambda, requests arrive as API Gateway HTTP API events instead of over Kestrel.
// Outside Lambda this does nothing, so `dotnet run` still starts a normal web server.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);

var app = builder.Build();

// Same prefix locally and behind API Gateway: /payments/...
var api = app.MapGroup("/payments");
api.MapGet("/health", () => TypedResults.Ok(new { status = "ok", service = "payments" }));

app.Run();

// Lets WebApplicationFactory<Program> find the entry point in tests.
public partial class Program;
