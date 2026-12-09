using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Payments.Api.Tests;

/// <summary>The real app with a made-up user pool, trusting a key made for this test run.</summary>
public sealed class PaymentsFactory : WebApplicationFactory<Program>
{
    public const string UserPoolId = "eu-central-1_TestPool";
    public const string ClientId = "test-client";
    public const string Issuer = $"https://cognito-idp.eu-central-1.amazonaws.com/{UserPoolId}";

    private readonly RSA rsa = RSA.Create(2048);

    public SecurityKey SigningKey => new RsaSecurityKey(rsa) { KeyId = "test-key" };

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("COGNITO_USER_POOL_ID", UserPoolId);
        builder.UseSetting("COGNITO_CLIENT_ID", ClientId);
        builder.ConfigureTestServices(services =>
            services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, jwt =>
            {
                var configuration = new OpenIdConnectConfiguration { Issuer = Issuer };
                configuration.SigningKeys.Add(SigningKey);
                jwt.ConfigurationManager = new StaticConfigurationManager<OpenIdConnectConfiguration>(configuration);
            }));
    }

    public static string SignToken(
        SecurityKey key,
        string sub = "user-123",
        string[]? groups = null,
        string clientId = ClientId,
        string tokenUse = "access",
        DateTime? expires = null)
    {
        var claims = new Dictionary<string, object>
        {
            ["sub"] = sub,
            ["client_id"] = clientId,
            ["token_use"] = tokenUse,
        };
        if (groups is not null) claims["cognito:groups"] = groups;

        var expiry = expires ?? DateTime.UtcNow.AddHours(1);
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Claims = claims,
            NotBefore = expiry.AddHours(-2),
            Expires = expiry,
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.RsaSha256),
        });
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) rsa.Dispose();
        base.Dispose(disposing);
    }
}
