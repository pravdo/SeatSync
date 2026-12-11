import { Component } from "@angular/core";
import { RouterLink } from "@angular/router";

@Component({
  selector: "ss-forbidden",
  imports: [RouterLink],
  template: `<h2>Not allowed</h2>
    <p>
      Your account doesn't have access to this page. <a routerLink="/events">Back to events</a>
    </p>`,
})
export default class ForbiddenPage {}
