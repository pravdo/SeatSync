import { DOCUMENT, effect, inject, Injectable, signal } from "@angular/core";

export type Theme = "light" | "dark";
const STORAGE_KEY = "seatsync-theme";

@Injectable({ providedIn: "root" })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly storage = this.document.defaultView?.localStorage;
  readonly theme = signal<Theme>(this.initialTheme());

  constructor() {
    effect(() => (this.document.documentElement.dataset["theme"] = this.theme()));
  }

  toggle(): void {
    const next = this.theme() === "dark" ? "light" : "dark";
    this.theme.set(next);
    this.storage?.setItem(STORAGE_KEY, next);
  }

  private initialTheme(): Theme {
    const saved = this.storage?.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    return this.document.defaultView?.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
}
