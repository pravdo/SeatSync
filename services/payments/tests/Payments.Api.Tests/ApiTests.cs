using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.IdentityModel.Tokens;

namespace Payments.Api.Tests;

public class ApiTests(PaymentsFactory factory) : IClassFixture<PaymentsFactory>
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private Task<HttpResponseMessage> Get(string path, string? token = null, string? correlationId = null)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, path);
        if (token is not null) request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (correlationId is not null) request.Headers.Add("x-correlation-id", correlationId);
        return factory.CreateClient().SendAsync(request, Cancel);
    }

    [Fact]
    public async Task HealthIsPublic()
    {
        var response = await Get("/payments/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(new Health("ok", "payments"), await response.Content.ReadFromJsonAsync<Health>(Cancel));
    }

    [Fact]
    public async Task MeReturnsTheUserFromTheToken()
    {
        var token = PaymentsFactory.SignToken(factory.SigningKey, sub: "user-42", groups: ["attendee"]);

        var response = await Get("/payments/me", token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var me = await response.Content.ReadFromJsonAsync<Me>(Cancel);
        Assert.Equal("user-42", me!.UserId);
        Assert.Equal(["attendee"], me.Groups);
    }

    [Fact]
    public async Task MissingTokenIs401ProblemDetailsWithTheCorrelationId()
    {
        var response = await Get("/payments/me", correlationId: "abc-123");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<Problem>(Cancel);
        Assert.Equal(401, problem!.Status);
        Assert.Equal("abc-123", problem.CorrelationId);
    }

    public static TheoryData<string> BadTokens => ["expired", "other client", "id token", "other key"];

    [Theory]
    [MemberData(nameof(BadTokens))]
    public async Task RejectsBadTokens(string kind)
    {
        using var otherRsa = RSA.Create(2048);
        var token = kind switch
        {
            "expired" => PaymentsFactory.SignToken(factory.SigningKey, expires: DateTime.UtcNow.AddMinutes(-10)),
            "other client" => PaymentsFactory.SignToken(factory.SigningKey, clientId: "someone-else"),
            "id token" => PaymentsFactory.SignToken(factory.SigningKey, tokenUse: "id"),
            _ => PaymentsFactory.SignToken(new RsaSecurityKey(otherRsa) { KeyId = "test-key" }),
        };

        Assert.Equal(HttpStatusCode.Unauthorized, (await Get("/payments/me", token)).StatusCode);
    }

    [Fact]
    public async Task EchoesTheCallersCorrelationIdOrCreatesOne()
    {
        var echoed = await Get("/payments/health", correlationId: "abc-123");
        var unsafeId = await Get("/payments/health", correlationId: "<script> id with spaces");

        Assert.Equal("abc-123", echoed.Headers.GetValues("x-correlation-id").Single());
        Assert.True(Guid.TryParse(unsafeId.Headers.GetValues("x-correlation-id").Single(), out _));
    }

    [Fact]
    public void RefusesToStartWithoutCognitoConfig()
    {
        using var misconfigured = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder
                .UseSetting("COGNITO_USER_POOL_ID", "not-a-pool")
                .UseSetting("COGNITO_CLIENT_ID", ""));

        var error = Assert.ThrowsAny<Exception>(() => misconfigured.CreateClient());

        Assert.Contains("COGNITO_USER_POOL_ID must be a user pool ID", error.ToString(), StringComparison.Ordinal);
        Assert.Contains("COGNITO_CLIENT_ID is required", error.ToString(), StringComparison.Ordinal);
    }

    private sealed record Health(string Status, string Service);

    private sealed record Me(string UserId, string[] Groups);

    private sealed record Problem(int Status, string? CorrelationId);
}
