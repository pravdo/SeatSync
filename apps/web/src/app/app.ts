import { Component, inject } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { Session } from "./core/session";
import { ThemeService } from "./core/theme";

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: "ss-root",
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
})
export class App {
  protected readonly session = inject(Session);
  protected readonly theme = inject(ThemeService);
}
