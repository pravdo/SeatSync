# SeatSync

Event ticketing with a live seat map, built as microservices on AWS. Two people can never buy the
same seat, and a failed payment rolls back cleanly.

> Status: **in development**.

## Stack

| Part                        | Tech                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------- |
| Web app                     | Angular 22 (standalone, zoneless, signals), NgRx Signals Store, TanStack Query, AG Grid, SCSS |
| Catalog, Booking, Analytics | NestJS (TypeORM, Knex + DynamoDB)                                                             |
| Payments                    | ASP.NET Core 10 Minimal APIs, EF Core, Stripe (test mode)                                     |
| Tickets                     | Lambda, S3, SES, KMS-signed QR codes                                                          |
| Messaging                   | EventBridge + SQS, Step Functions checkout saga                                               |
| Infra                       | AWS CDK (TypeScript), GitHub Actions with OIDC                                                |

## Repo layout (target)

```text
apps/web/              Angular app
services/catalog/      NestJS — events, venues, seat layouts, prices
services/booking/      NestJS — seat holds (DynamoDB), orders (Postgres), starts the saga
services/analytics/    NestJS — CQRS read model + organizer copilot
services/payments/     ASP.NET Core 10 — payment intents, refunds, Stripe webhooks
functions/tickets/     Lambda — PDF/QR tickets, email
libs/contracts/        JSON Schemas for events → generated TS types + C# records
libs/shared-nest/      logging, outbox, idempotency, auth
infra/                 AWS CDK app
docs/                  ADRs, diagrams
```

## Roadmap

0. Foundations (repo scaffold ✅, decisions → ADRs)
1. Walking skeleton (Nx, CDK, CI/CD with OIDC, Cognito, health endpoints)
2. Catalog + browse UI
3. Seat holds + live seat map
4. Payments + checkout saga
5. Tickets + check-in PWA
6. Organizer dashboard + read model
7. AI features (natural-language search, organizer copilot)
8. Hardening (load test, tracing, chaos test) + showcase

## Docs

- [Architecture decision records](docs/adr)
