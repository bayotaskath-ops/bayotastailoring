# Bayotas TSMS Copilot Instructions

## Project scope

- Treat `capstone/docs/plan.md`, `capstone/docs/ERD.md`, and `capstone/README.md`
  as the project scope references.
- Keep all new capstone implementation inside `capstone/`.
- Never modify the existing root `client/` application or its files unless the
  user explicitly authorizes it.
- Preserve exactly three application tables: `customers`, `orders`, and
  `order_items`.
- Preserve the four approved API route patterns.
- Only `create` and `suggest-category` are approved POST actions.
- Treat customer-candidate lookup and POST-create conflict responses as
  proposed, not approved.
- Do not introduce unapproved features, routes, tables, or dependencies.

## Security and data

- Keep API keys, Supabase credentials, and other secrets on the server.
- Never expose or commit credentials.
- Use fictional data only.

## Implementation workflow

- Implement one feature at a time.
- Before each implementation step, explain the intended changes.
- After each step, review the diff and run relevant tests.
- Stop and ask the user before making changes outside the approved scope.
