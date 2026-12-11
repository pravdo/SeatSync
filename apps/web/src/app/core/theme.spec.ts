import { TestBed } from "@angular/core/testing";
import { ThemeService } from "./theme";

describe("ThemeService", () => {
  beforeEach(() => localStorage.clear());

  function create() {
    const theme = TestBed.inject(ThemeService);
    TestBed.tick();
    return theme;
  }

  it("uses the saved theme and applies it to the page", () => {
    localStorage.setItem("seatsync-theme", "dark");
    const theme = create();
    expect(theme.theme()).toBe("dark");
    expect(document.documentElement.dataset["theme"]).toBe("dark");
  });

  it("ignores an invalid saved value", () => {
    localStorage.setItem("seatsync-theme", "neon");
    expect(["light", "dark"]).toContain(create().theme());
  });

  it("toggles, applies and remembers the choice", () => {
    localStorage.setItem("seatsync-theme", "light");
    const theme = create();
    theme.toggle();
    TestBed.tick();
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(localStorage.getItem("seatsync-theme")).toBe("dark");
  });
});
