# Bayotas Tailoring Management System - Capstone MVP

This directory contains planning documentation for an isolated capstone MVP.
It is separate from the existing Bayotas TSMS application. No application
code, database objects, credentials, dependencies, or deployment configuration
are included yet.

## SDG and community problem

- **SDG:** 8 - Decent Work and Economic Growth.
- **Community:** Small tailoring businesses and their customers.
- **Problem:** Customer orders and garment production status can be scattered
  across paper notes, notebooks, and messages.
- **Proposed measure:** Reduce the time needed to find a customer order and
  check its current production status.

## MVP scope

The MVP uses fictional data and supports:

- customer records;
- tailoring orders linked to customers;
- garment items linked to orders;
- reusable customer measurement profiles;
- measurement profile version history;
- immutable order-item measurement snapshots;
- order search;
- AI-assisted garment-category suggestion for review.

The MVP excludes login, payments, SMS, staff permissions, receipts, complex
production checklists, and other features from the existing TSMS.

## Approved architecture status

The project owner has approved:

- exactly four API route patterns:
  `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, and
  `PUT /api/orders/:id`;
- POST `/api/orders` operation dispatch using `action: "create"` or
  `action: "suggest-category"`;
- exactly three application tables:
  `customers`, `orders`, and `order_items`;
- an isolated `capstone/` project.

The instructor's acceptance of operation dispatch under a single POST route
still needs confirmation. Candidate responses and POST-create conflict
responses for customer selection are proposed API contract changes, not
approved features. Future measurement profile update actions or routes are
deferred and require approval rather than being silently added.

No Express backend, Supabase database, live AI feature, or Vercel deployment
is claimed as implemented at this planning stage.

## Planning-only setup guidance

This repository currently contains planning documents, not a runnable MVP.
Before implementation, use the approved plan and resolve the decisions listed
there.

When implementation is later approved:

1. Work only inside `capstone/`; do not move or modify the existing
   `client/` application.
2. Scaffold separate React/Vite client and Express server foundations.
3. Configure Supabase and create the exactly-three-table migrations described
   by `docs/plan.md` and `docs/ERD.md`.
4. Keep Supabase and AI credentials in server environment variables. Do not
   put secrets in `VITE_*` variables or committed `.env` files.
5. Use fictional seed data from `docs/sample-data.json`.
6. Implement only the approved route patterns and POST actions.
7. Test routes with `api.http`, including bad-input cases.
8. Build the UI with mock data, then connect live MVP data and server-side AI.
9. Debug, deploy to Vercel, verify the deployment, and create `v0.2.0` only
   after those items are actually available.

The following are not a setup claim and must not be represented as complete
until verified:

- a public GitHub repository;
- a live Vercel URL;
- a provisioned Supabase project;
- a working Express backend;
- a live AI provider integration; or
- a verified `v0.2.0` tag.

## Planning documents

- [Implementation plan](docs/plan.md)
- [ERD](docs/ERD.md)
- [Fictional sample data](docs/sample-data.json)
- [Prompt log](PROMPT_LOG.md)
- [API HTTP requests](api.http)

GitHub, Vercel, Supabase, Express implementation, provider selection,
credentials, and live deployment remain future/verification items.
