# Bayotas Tailoring Management System

Bayotas Tailoring Management System (TSMS) is a React/Vite project for
organizing tailoring business records. This repository contains an existing
local frontend and a separate, planning-only capstone MVP.

## Sustainable Development Goal

This project supports **UN Sustainable Development Goal 8: Decent Work and
Economic Growth** by helping a small tailoring business improve organization,
productivity, customer-order tracking, and recordkeeping.

## Repository layout

- [`client/`](client/) — existing React/Vite TSMS frontend using browser-local
  `localStorage` data.
- [`capstone/`](capstone/) — isolated capstone MVP area. It has planning
  documents and separate client/server foundations; implementation and live
  integrations must remain isolated from the existing `client/`.
- [`docs/`](docs/) — repository and broader TSMS planning context.
- [`database/`](database/) — database-related repository files, if present.
- [`api.http`](api.http) — placeholder/API test requests; no live Express or
  Supabase API is currently configured.
- [`PROMPT_LOG.md`](PROMPT_LOG.md) — record of significant coding-agent work.

The existing full TSMS and the approved isolated capstone should not be
presented as the same application.

## Current status

- The existing [client](client/) is a React/Vite application.
- Existing frontend data may be stored locally in `localStorage`.
- Supabase, Express, server-side authentication, RLS, and deployment are not
  verified as active unless separately implemented and documented.
- [capstone/](capstone/) is planning-only at this stage: no runnable MVP,
  database objects, credentials, or live deployment should be assumed.
- The capstone README, implementation plan, and ERD are the scope references
  for the isolated project.

## Existing frontend

Requirements:

- Node.js and npm

From the repository root:

```powershell
cd client
npm install
npm run dev
```

Useful scripts:

- `npm run dev` — start the Vite development server
- `npm run build` — create a production build
- `npm run lint` — run the configured lint check
- `npm run preview` — preview a production build

## Capstone MVP scope

The approved isolated design uses:

- exactly four API route patterns:
  `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders`, and
  `PUT /api/orders/:id`;
- operation dispatch on `POST /api/orders` for only `create` and
  `suggest-category`;
- exactly three application tables:
  `customers`, `orders`, and `order_items`;
- server-side AI suggestions for review, with credentials kept on the server;
- fictional data only.

See [capstone/README.md](capstone/README.md), [capstone/docs/plan.md](capstone/docs/plan.md),
and [capstone/docs/ERD.md](capstone/docs/ERD.md) for the proposed architecture
and approval status.

Instructor acceptance of operation dispatch under the POST route and other
proposal items noted in the capstone plan require confirmation before
implementation assumptions are treated as approved.

## Planning documents

- [Repository plan](docs/plan.md)
- [Repository ERD](docs/ERD.md)
- [Sample data](docs/sample-data.json)
- [Supabase setup notes](docs/supabase-setup.md)
- [Capstone README](capstone/README.md)
- [Capstone implementation plan](capstone/docs/plan.md)
- [Capstone ERD](capstone/docs/ERD.md)

## Security

- Do not commit API keys, Supabase credentials, service-role keys, or other
  secrets.
- Keep server credentials in environment variables and use non-secret
  `.env.example` files for variable names.
- Do not put secrets in browser/Vite variables or Git.
- Use fictional data for demos and documentation.
