# Bayotas Tailoring Management System — Capstone Plan

> **Separate capstone planning:** This root document describes the broader
> repository/lab planning context and the existing full TSMS. The isolated,
> approved four-route/three-table capstone architecture is documented in
> [`../capstone/docs/plan.md`](../capstone/docs/plan.md). Project-owner
> approval is recorded there; instructor acceptance of POST operation dispatch
> still requires confirmation.

## Project problem

Small tailoring shops often manage customer profiles, orders, production,
payments, pickups, and staff records through scattered notebooks or separate
spreadsheets. This fragmentation can cause missed deadlines, duplicate work,
unclear balances, and weak handover records.

## Sustainable Development Goal

The project is linked to **United Nations Sustainable Development Goal 8:
Decent Work and Economic Growth**, specifically improved productivity,
organization, and recordkeeping for a local micro/small tailoring business.

## Proposed outcome

Bayotas Tailoring Management System provides a single local workspace for:

- customer records and profiles;
- orders and garment details;
- production checklist tracking;
- payments and receipts;
- pickup scheduling and order release;
- staff identity and role workflows;
- reports, notifications, and activity history.

## Current implementation status

The existing frontend is a React/Vite application with browser-local
localStorage data. Supabase, Express, server-side authentication, RLS, and
deployment are not active in the current frontend unless separately configured
and verified.

## Step 1–12 delivery map

1. Define the community problem and SDG.
2. Create the repository and project README.
3. Set up React/Vite client foundation.
4. Design the ERD and data model.
5. Add core customer, order, and production workflows.
6. Add payment, receipt, release, staff, report, and notification workflows.
7. Add responsive and accessibility-focused UI.
8. Prepare Express/Supabase/API integration work.
9. Prepare isolated and regression test cases.
10. Deploy the frontend and backend only after credentials/configuration exist.
11. Prepare a 2–3 minute demo and 60-second lightning demo.
12. Document links, commits, tag, and final test evidence.

## Scope for the next integration stage

- Move local business entities to a documented PostgreSQL/Supabase schema.
- Add Supabase Authentication and server-side authorization.
- Use Express only where trusted server-side operations are required.
- Apply RLS and test Owner/Staff roles with real authenticated accounts.
- Do not expose service-role keys or secrets in the frontend.
- Keep localStorage limited to a development/demo mode unless a migration
  explicitly replaces it.

## Risks

- Browser-local localStorage is not synchronized or a security boundary.
- Frontend role checks cannot secure production data.
- Local sequence/counter writes are vulnerable to multi-tab or concurrent write
  loss.
- Photos and receipts can exceed browser storage quotas.
- Deployment status must not be represented as complete until URLs and checks
  are verified.

## Deliverables checklist

- [ ] Live Vercel URL
- [ ] Public GitHub repository
- [ ] README includes SDG, problem, setup, and limitations
- [ ] `docs/` plan, ERD, and sample JSON
- [ ] `PROMPT_LOG.md`
- [ ] `api.http`
- [ ] Small commits
- [ ] Tag `v0.2.0`
- [ ] Video demo link
- [ ] 60-second lightning demo
