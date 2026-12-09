using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.Tokens;

namespace Payments.Api;

internal static partial class CognitoAuth
{
    [GeneratedRegex(@"^[a-z]{2}-[a-z]+-\d_\w+$")]
    private static partial Regex UserPoolIdFormat();

    /// <summary>
    /// Every endpoint needs a valid Cognito access token unless it allows anonymous access. API Gateway
    /// checks the token too; checking here as well protects local runs and any misconfigured route.
    /// </summary>
    public static void AddCognitoAuth(this WebApplicationBuilder builder)
    {
        var userPoolId = builder.Configuration["COGNITO_USER_POOL_ID"] ?? "";
        var clientId = builder.Configuration["COGNITO_CLIENT_ID"] ?? "";
        List<string> errors = [];
        if (!UserPoolIdFormat().IsMatch(userPoolId))
            errors.Add("COGNITO_USER_POOL_ID must be a user pool ID like eu-central-1_AbC123");
        if (clientId.Length == 0)
            errors.Add("COGNITO_CLIENT_ID is required");
        if (errors.Count > 0)
            throw new InvalidOperationException($"Invalid configuration: {string.Join("; ", errors)}");

        var issuer = $"https://cognito-idp.{userPoolId.Split('_')[0]}.amazonaws.com/{userPoolId}";
        builder.Services.AddAuthentication().AddJwtBearer(jwt =>
        {
            jwt.Authority = issuer;
            jwt.MapInboundClaims = false;
            jwt.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = issuer,
                // Cognito access tokens name the app client in `client_id`, not `aud`: checked below.
                ValidateAudience = false,
                NameClaimType = "sub",
                RoleClaimType = "cognito:groups",
            };
            jwt.Events = new()
            {
                OnTokenValidated = context =>
                {
                    var user = context.Principal;
                    if (user?.FindFirst("token_use")?.Value != "access" || user.FindFirst("client_id")?.Value != clientId)
                        context.Fail("Not an access token for this app client");
                    return Task.CompletedTask;
                },
            };
        });
        builder.Services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
    }
}
