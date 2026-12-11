import { HttpClient, HttpContext } from "@angular/common/http";
import { Component, inject } from "@angular/core";
import { injectQuery } from "@tanstack/angular-query";
import { lastValueFrom } from "rxjs";
import { APP_CONFIG } from "../core/app-config";
import { CORRELATION_ID } from "../core/correlation";
import { Session } from "../core/session";

interface Me {
  userId: string;
  groups: string[];
}

/** Calls a Node and a .NET service with the same token and correlation ID: sign-in works end to end. */
@Component({
  selector: "ss-account",
  template: `
    <h2>Account</h2>
    <p>
      Signed in as <strong>{{ session.user()?.email }}</strong>
    </p>
    <dl>
      @for (check of checks; track check.name) {
        <dt>{{ check.name }} service</dt>
        <dd>
          @if (check.query.isPending()) {
            Checking…
          } @else if (check.query.isError()) {
            <span class="error">Could not reach the service.</span>
          } @else {
            {{ check.query.data()?.userId }}
            · roles: {{ check.query.data()?.groups?.join(", ") || "none" }}
          }
        </dd>
      }
    </dl>
  `,
})
export default class AccountPage {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;
  private readonly context = new HttpContext().set(CORRELATION_ID, crypto.randomUUID());
  protected readonly session = inject(Session);

  protected readonly checks = ["booking", "payments"].map((name) => ({
    name,
    query: injectQuery(() => ({
      queryKey: ["me", name],
      queryFn: () =>
        lastValueFrom(this.http.get<Me>(`${this.apiUrl}/${name}/me`, { context: this.context })),
    })),
  }));
}
