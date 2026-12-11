import { signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter, Router, UrlTree } from "@angular/router";
import { OidcSecurityService } from "angular-auth-oidc-client";
import { APP_CONFIG } from "./app-config";
import { roleGuard, Session } from "./session";

function setup(isAuthenticated: boolean, userData: Record<string, unknown> | null) {
  const oidc = {
    authenticated: signal({ isAuthenticated, allConfigsAuthenticated: [] }),
    userData: signal({ userData, allUserData: [] }),
    authorize: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: OidcSecurityService, useValue: oidc },
      { provide: APP_CONFIG, useValue: {} },
    ],
  });
  return { session: TestBed.inject(Session), oidc };
}

const organizer = { email: "org@example.com", "cognito:groups": ["organizer"] };

describe("Session", () => {
  it("reads the email and groups from the ID token", () => {
    const { session } = setup(true, organizer);
    expect(session.user()).toEqual({ email: "org@example.com", groups: ["organizer"] });
    expect(session.hasRole("organizer")).toBe(true);
  });

  it("treats a user without groups as having no roles", () => {
    const { session } = setup(true, { email: "fan@example.com" });
    expect(session.user()?.groups).toEqual([]);
    expect(session.hasRole("organizer")).toBe(false);
  });

  it("has no user while signed out, even if stale user data is left", () => {
    const { session } = setup(false, organizer);
    expect(session.signedIn()).toBe(false);
    expect(session.user()).toBeNull();
  });

  it("starts sign-in through the library", () => {
    const { session, oidc } = setup(false, null);
    session.signIn();
    expect(oidc.authorize).toHaveBeenCalled();
  });
});

describe("roleGuard", () => {
  const run = () =>
    TestBed.runInInjectionContext(() => roleGuard("organizer")({} as never, {} as never));

  it("lets users with the role through", () => {
    setup(true, organizer);
    expect(run()).toBe(true);
  });

  it("sends everyone else to /forbidden", () => {
    setup(true, { email: "fan@example.com" });
    const result = run() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe("/forbidden");
  });
});
