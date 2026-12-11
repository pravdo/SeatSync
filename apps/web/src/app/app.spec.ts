import { computed, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { App } from "./app";
import { Session, User } from "./core/session";

async function render(user: User | null) {
  const current = signal(user);
  const session = {
    user: current,
    signedIn: computed(() => current() !== null),
    hasRole: (role: string) => current()?.groups.includes(role) ?? false,
    signIn: vi.fn(),
    signOut: vi.fn(),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Session, useValue: session }],
  });
  const fixture = TestBed.createComponent(App);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const links = [...el.querySelectorAll("nav a")].map((a) => a.textContent?.trim());
  const button = (label: string) =>
    [...el.querySelectorAll("button")].find((b) => b.textContent?.trim() === label);
  return { el, links, button, session };
}

describe("App shell", () => {
  it("offers sign-in and only public links to visitors", async () => {
    const { links, button, session } = await render(null);
    expect(links).toEqual(["Events"]);
    button("Sign in")?.click();
    expect(session.signIn).toHaveBeenCalled();
  });

  it("shows the user's links, email and sign-out", async () => {
    const { el, links, button, session } = await render({ email: "fan@example.com", groups: [] });
    expect(links).toEqual(["Events", "My tickets"]);
    expect(el.textContent).toContain("fan@example.com");
    button("Sign out")?.click();
    expect(session.signOut).toHaveBeenCalled();
  });

  it("shows the organizer link only to organizers", async () => {
    const { links } = await render({ email: "org@example.com", groups: ["organizer"] });
    expect(links).toContain("Organizer");
  });
});
