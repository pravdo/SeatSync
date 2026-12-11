import { Route } from "@angular/router";
import { autoLoginPartialRoutesGuard } from "angular-auth-oidc-client";
import { roleGuard } from "./core/session";

export const appRoutes: Route[] = [
  { path: "", pathMatch: "full", redirectTo: "events" },
  { path: "events", title: "Events · SeatSync", loadComponent: () => import("./pages/events") },
  {
    path: "tickets",
    title: "My tickets · SeatSync",
    canActivate: [autoLoginPartialRoutesGuard],
    loadComponent: () => import("./pages/tickets"),
  },
  {
    path: "organizer",
    title: "Organizer · SeatSync",
    canActivate: [autoLoginPartialRoutesGuard, roleGuard("organizer")],
    loadComponent: () => import("./pages/organizer"),
  },
  {
    path: "account",
    title: "Account · SeatSync",
    canActivate: [autoLoginPartialRoutesGuard],
    loadComponent: () => import("./pages/account"),
  },
  {
    path: "forbidden",
    title: "Not allowed · SeatSync",
    loadComponent: () => import("./pages/forbidden"),
  },
  { path: "**", redirectTo: "events" },
];
