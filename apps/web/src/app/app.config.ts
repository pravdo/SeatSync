import { provideHttpClient, withFetch, withInterceptors } from "@angular/common/http";
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from "@angular/core";
import { provideRouter } from "@angular/router";
import { provideTanStackQuery, QueryClient } from "@tanstack/angular-query";
import {
  authInterceptor,
  provideAuth,
  withAppInitializerAuthCheck,
} from "angular-auth-oidc-client";
import { appRoutes } from "./app.routes";
import { APP_CONFIG, AppConfig } from "./core/app-config";
import { correlationInterceptor } from "./core/correlation";

const SERVICES = ["catalog", "booking", "analytics", "payments"];

export function appConfig(config: AppConfig): ApplicationConfig {
  const region = config.userPoolId.split("_")[0];
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      { provide: APP_CONFIG, useValue: config },
      provideRouter(appRoutes),
      provideHttpClient(withFetch(), withInterceptors([correlationInterceptor, authInterceptor()])),
      provideAuth(
        {
          config: {
            authority: `https://cognito-idp.${region}.amazonaws.com/${config.userPoolId}`,
            clientId: config.clientId,
            redirectUrl: location.origin,
            postLogoutRedirectUri: location.origin,
            scope: "openid email profile",
            responseType: "code",
            silentRenew: true,
            useRefreshToken: true,
            ignoreNonceAfterRefresh: true,
            autoUserInfo: false,
            // The access token is attached only to our own API, never to third parties.
            secureRoutes: SERVICES.map((service) => `${config.apiUrl}/${service}/`),
          },
        },
        withAppInitializerAuthCheck(),
      ),
      provideTanStackQuery(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } })),
    ],
  };
}
