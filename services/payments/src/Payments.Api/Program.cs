using System.Security.Claims;
using Payments.Api;

var builder = WebApplication.CreateBuilder(args);

// On AWS Lambda, requests arrive as API Gateway HTTP API events instead of over Kestrel.
// Outside Lambda this does nothing, so `dotnet run` still starts a normal web server.
builder.Services.AddAWSLambdaHosting(LambdaEventSource.HttpApi);
builder.AddJsonLogging();
builder.AddCognitoAuth();
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
    context.ProblemDetails.Extensions["correlationId"] = context.HttpContext.TraceIdentifier);

var app = builder.Build();

app.UseCorrelationAndRequestLogging();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseAuthentication();
app.UseAuthorization();

// Same prefix locally and behind API Gateway: /payments/...
var api = app.MapGroup("/payments");
api.MapGet("/health", () => TypedResults.Ok(new { status = "ok", service = "payments" }))
    .AllowAnonymous();
api.MapGet("/me", (ClaimsPrincipal user) => TypedResults.Ok(new
{
    userId = user.FindFirstValue("sub"),
    groups = user.FindAll("cognito:groups").Select(claim => claim.Value),
}));

app.Run();

// Lets WebApplicationFactory<Program> find the entry point in tests.
public partial class Program;
