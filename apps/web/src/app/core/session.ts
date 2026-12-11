import { computed, inject, Injectable } from "@angular/core";
import { CanActivateFn, Router } from "@angular/router";
import { OidcSecurityService } from "angular-auth-oidc-client";
import { APP_CONFIG } from "./app-config";

export interface User {
  email: string;
  groups: string[];
}

/** The signed-in user, read from the Cognito ID token. Display only: the API trusts the access token. */
@Injectable({ providedIn: "root" })
export class Session {
  private readonly oidc = inject(OidcSecurityService);
  private readonly config = inject(APP_CONFIG);

  readonly signedIn = computed(() => this.oidc.authenticated().isAuthenticated);
  readonly user = computed<User | null>(() => {
    const claims = this.oidc.userData().userData as Record<string, unknown> | null;
    if (!this.signedIn() || !claims) return null;
    const groups = claims["cognito:groups"];
    return { email: String(claims["email"] ?? ""), groups: Array.isArray(groups) ? groups : [] };
  });

  hasRole(role: string): boolean {
    return this.user()?.groups.includes(role) ?? false;
  }

  signIn(): void {
    this.oidc.authorize();
  }

  /** Clears local tokens, then ends the Cognito session (Cognito has no OIDC end_session endpoint). */
  signOut(): void {
    this.oidc.logoffLocal();
    const query = new URLSearchParams({
      client_id: this.config.clientId,
      logout_uri: location.origin,
    });
    location.assign(`${this.config.authUrl}/logout?${query}`);
  }
}

export const roleGuard =
  (role: string): CanActivateFn =>
  () =>
    inject(Session).hasRole(role) || inject(Router).parseUrl("/forbidden");
