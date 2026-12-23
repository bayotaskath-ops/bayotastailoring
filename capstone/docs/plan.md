# Bayotas TSMS Capstone Implementation Plan

## Document status

Planning only. This plan describes a proposed isolated implementation under
`capstone/`. No application code, database objects, dependencies, credentials,
deployment settings, or Supabase/Express projects have been created.

## Approval record

**Approved by the project owner:**

- exactly four API routes;
- POST `/api/orders` operation dispatch;
- exactly three application tables;
- preservation of the existing local TSMS; and
- AI suggestion through Express with the key kept server-side.

**Instructor acceptance pending:** whether operation dispatch on the single
POST `/api/orders` route is considered compliant with the assignment's
four-endpoint requirement.

The approved architecture must not be expanded silently.

## 1. Project structure

The existing application is to remain untouched. The proposed isolated layout
is:

```text
capstone/
  README.md
  api.http
  PROMPT_LOG.md
  package.json          # future implementation only
  vercel.json           # future deployment only
  client/
  server/
  api/
  database/
  docs/
    plan.md
    ERD.md
    sample-data.json
```

No files should be moved out of or into the existing application.

### Proposed frontend

`capstone/client/` will contain React/Vite UI for:

- order search;
- order list;
- order detail;
- order/customer/garment create/update forms;
- measurement profile entry and review;
- AI suggestion review.

### Proposed server

`capstone/server/` will contain Express application and route logic.

### Proposed Vercel adapter

`capstone/api/` may contain a Vercel serverless entry that imports/exports the
Express app. This is a future proposed structure, not a created configuration.

## 2. Instructor workflow

- **Steps 1–2:** Master prompt, planning mode, review, approval, and save plan.
- **Step 3:** Scaffold client/server, add the rule file, and configure
  `.gitignore`.
- **Steps 4–5:** Set up Supabase, configure `server/.env`, run migrations, and
  add seed data.
- **Steps 6–7:** Implement the API one resource at a time and test using
  `api.http`, including bad-input cases.
- **Steps 8–9:** Build the UI with mock data, then connect live data and
  implement the AI feature with the key kept on the server.
- **Steps 10–12:** Debug using exact errors, deploy to Vercel, verify
  deployment, and create the `v0.2.0` tag.

These are workflow groupings, not separate activities to be invented or
reordered.

## 3. MVP scope

The MVP uses fictional data and supports:

- customer records;
- tailoring orders linked to customers;
- garment items linked to orders;
- reusable customer measurement profiles;
- measurement version history;
- immutable order-item measurement snapshots;
- order search;
- AI-assisted garment-category suggestion for review.

The MVP excludes login, payments, SMS, staff permissions, receipts, complex
production checklists, and other features from the existing TSMS.

The existing React application is unchanged and the MVP remains isolated under
`capstone/`.

## 4. Four API routes

These are exactly the four application route patterns.

### 1. `GET /api/orders`

List/search orders. One `q` parameter may search order number, customer name,
or status.

The approved contract searches order records and may include customer name in
order results.

Example approved-style response:

```json
[
  {
    "id": "11111111-1111-4111-8111-111111111111",
    "orderNumber": "BT-1001",
    "customerName": "Fictional Customer 1",
    "status": "received",
    "orderDate": "2026-12-20",
    "pickupDate": "2026-12-27"
  }
]
```

#### Proposed existing-customer candidate response change

The following response-contract change is **proposed, not approved**:

`GET /api/orders?q=...` may return matching orders plus `customerCandidates`,
including customers that have no orders. It remains the existing route and
adds no route.

```json
{
  "orders": [],
  "customerCandidates": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "name": "Fictional Customer 1"
    }
  ]
}
```

This proposed behavior would:

1. search `q` against order data and customer candidate data;
2. include customers with no orders only if approved;
3. require explicit user selection;
4. require an explicit `customerId` in create requests for existing customers;
5. never attach an order by name alone; and
6. keep same-name customers as separate candidates.

Until this contract change is approved, it must not be described as an existing
feature. Existing customers without orders must not be assumed to be discoverable
through the approved order-search response.

### 2. `GET /api/orders/:id`

Retrieve one order with its customer and garment items.

Example:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "orderNumber": "BT-1001",
  "status": "received",
  "orderDate": "2026-12-20",
  "pickupDate": "2026-12-27",
  "notes": "Fictional fitting note",
  "customer": {
    "id": "22222222-2222-4222-8222-222222222222",
    "name": "Fictional Customer 1"
  },
  "items": [
    {
      "id": "33333333-3333-4333-8333-333333333333",
      "garmentDescription": "Long formal garment",
      "garmentCategory": "dress",
      "quantity": 1
    }
  ]
}
```

### 3. `POST /api/orders`

This route uses operation dispatch.

Its body must include an `action` field:

- `action: "create"` — create customer/order/items;
- `action: "suggest-category"` — call the AI provider and return a reviewable
  suggestion; do not write to PostgreSQL.

No additional POST action is approved.

#### Create operation

Example:

```json
{
  "action": "create",
  "customer": {
    "name": "Fictional Customer 1"
  },
  "order": {
    "orderNumber": "BT-1001",
    "status": "received",
    "orderDate": "2026-12-20",
    "pickupDate": "2026-12-27",
    "notes": "Fictional fitting note"
  },
  "items": [
    {
      "garmentDescription": "Long formal garment",
      "garmentCategory": "dress",
      "quantity": 1
    }
  ]
}
```

Create success example:

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "orderNumber": "BT-1001",
  "status": "received",
  "customer": {
    "id": "22222222-2222-4222-8222-222222222222",
    "name": "Fictional Customer 1"
  },
  "items": [
    {
      "id": "33333333-3333-4333-8333-333333333333",
      "garmentDescription": "Long formal garment",
      "garmentCategory": "dress",
      "quantity": 1
    }
  ]
}
```

#### Proposed POST-create customer conflict response

A response such as `409 CUSTOMER_SELECTION_REQUIRED` containing candidate IDs
is also a **proposed POST-create contract change**, not an approved create
behavior.

It could be shaped as:

```json
{
  "error": {
    "code": "CUSTOMER_SELECTION_REQUIRED",
    "message": "Select an existing customer or explicitly create a new customer."
  },
  "customerCandidates": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "name": "Fictional Customer 1"
    }
  ]
}
```

If this proposed behavior is later approved, the caller must explicitly supply
`customerId` for an existing customer or an explicit create-new confirmation.
No lookup route or additional POST action is added.

#### Suggest-category operation

Example:

```json
{
  "action": "suggest-category",
  "description": "Long formal garment for a school program"
}
```

Example response:

```json
{
  "suggestion": {
    "category": "dress",
    "explanation": "Suggested for user review.",
    "requiresReview": true
  }
}
```

The AI provider call occurs only on the Express server. The provider key stays
server-side. The returned suggestion is not automatically stored or saved.

### 4. `PUT /api/orders/:id`

Update an existing order and replace/update its garment items.

Example:

```json
{
  "status": "in_progress",
  "orderDate": "2026-12-20",
  "pickupDate": "2026-12-28",
  "notes": "Updated fictional fitting note",
  "items": [
    {
      "garmentDescription": "Long formal garment",
      "garmentCategory": "dress",
      "quantity": 2
    }
  ]
}
```

Customer linkage and order number should remain unchanged unless an explicit
future approval adds customer-edit behavior.

## 5. Instructor acceptance caveat

The project owner approves operation dispatch on POST `/api/orders`, but the
instructor's interpretation of “four endpoints” still needs confirmation.
If the instructor requires one externally visible route to perform only one
semantic operation, this architecture may not be accepted. The owner should
ask the instructor before implementation.

No separate AI route is planned because that would exceed the approved
four-route limit.

## 6. Exactly three application database tables

Only these application tables are planned:

1. `customers`
2. `orders`
3. `order_items`

No staff, payment, receipt, SMS, notification, auth, separate measurement, or
extra application table is planned.

### `customers`

- `id`
- `name`
- `measurement_profiles`
- `created_at`
- `updated_at`

`measurement_profiles` is JSONB. It stores reusable profiles and immutable
measurement-version history.

Name constraints and duplicate-name behavior require approval. The MVP should
use fictional names and avoid phone/address/identity fields.

Normalized name matches must not automatically identify or merge customers.
Two customers with the same normalized name remain separate candidates unless
the user explicitly selects or confirms one.

### `orders`

- `id`
- `order_number`
- `customer_id`
- `status`
- `order_date`
- `pickup_date`
- `notes`
- `created_at`
- `updated_at`

### `order_items`

- `id`
- `order_id`
- `garment_description`
- `garment_category`
- `quantity`
- `measurement_snapshot`
- `created_at`
- `updated_at`

Relationships:

```text
customers 1 -> many orders
orders    1 -> many order_items
```

Database functions or RPC wrappers are not additional application tables.

## 7. Customer measurement lifecycle

### Initial measurement profile creation

Initial profiles may be created for a customer only as part of the approved
create workflow:

- for a newly created customer, nested profiles may receive request-local
  `profileRef` values and are assigned real profile IDs during create;
- an existing customer selected explicitly may use an already existing profile;
- create must not silently update or add profiles to an existing customer unless
  an approved route-contract amendment explicitly permits it.

A request-local reference is not a database ID. Express or PostgreSQL generates
the real profile ID, and an item in the same create request may reference the
request-local profile and receive a snapshot of the generated active version.

### Immutable order-item measurement snapshots

`order_items.measurement_snapshot` is a JSONB copy of the customer profile,
profile version, capture timestamp, and measurements used for that item.

Example:

```json
{
  "capturedAt": "2026-12-20T09:00:00Z",
  "customerId": "22222222-2222-4222-8222-222222222222",
  "profileId": "f0e04a6a-a2ca-4bb3-b9d5-1ed6b0f4a9ab",
  "profileName": "Standard",
  "profileVersion": 1,
  "measurements": {
    "chest": {
      "value": 98,
      "unit": "cm"
    }
  }
}
```

The snapshot is copied and historical. Updating or superseding the reusable
customer profile must not rewrite existing order-item snapshots.

### Future measurement profile updates

No route or approved POST action currently implements future profile updates.
`POST /api/orders` remains limited to `create` and `suggest-category`.
`update-customer-measurements` must not be silently added.

Full post-create measurement updates are therefore deferred or require an
explicit instructor/project-owner-approved contract amendment. This plan does
not claim that profile updates are implemented.

If an amendment is approved later, it must preserve:

- exactly four route patterns;
- no new route;
- version append/supersede behavior;
- exactly one active profile version;
- immutable historical snapshots; and
- concurrency protection.

## 8. Customer identification and existing customers

Same-name customers must not be merged or selected automatically.

For an existing customer:

1. the frontend/user selects the customer explicitly;
2. the create request supplies `customerId`;
3. Express verifies that the customer exists;
4. Express optionally verifies supplied name context;
5. the order is created for that exact customer.

A proposed GET candidate response or POST-create conflict response may support
explicit selection, but those response contracts require approval. No customer
lookup route is planned.

## 9. Atomic create

A stored PostgreSQL/RPC transaction is preferred for one atomic operation:

1. validate customer/order/items in Express;
2. find or explicitly select/create the customer;
3. create initial profiles and versions;
4. insert order;
5. snapshot items;
6. commit all changes;
7. roll back on failure.

The SQL function is a database object but not an additional application table.

Partial-failure handling:

- no orphan customer/order/item should remain after the database transaction;
- unique order-number conflicts should return `409`;
- invalid input should return `400`;
- database/provider failures should return a safe `500`;
- SQL/provider details must not be returned.

## 10. PUT update behavior

Express should:

1. validate `:id`;
2. validate status/dates/notes/items;
3. verify the order exists;
4. update order fields;
5. replace or update garment items;
6. preserve existing snapshots unless an approved selection explicitly replaces
   one;
7. commit atomically;
8. roll back on failure.

The update is not allowed to create or attach an unrelated customer.

## 11. Status codes and safe errors

Suggested:

- `200` successful read/update;
- `201` successful create;
- `400` invalid input;
- `404` order not found;
- `409` conflict;
- `502` AI/provider failure;
- `500` unexpected server/database failure.

Safe error shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Description is required."
  }
}
```

## 12. AI workflow

1. React sends `action: "suggest-category"` to `POST /api/orders`.
2. Express validates the description.
3. Express calls the AI provider using a server-side key.
4. Express validates and normalizes the provider response.
5. Express returns a suggestion with `requiresReview: true`.
6. React displays the suggestion.
7. The user accepts or edits it.
8. React includes the confirmed category in create or update data.
9. AI suggestions are never automatically saved.

## 13. Security

No login is included. This is a public, no-login fictional-data demo and not
production multi-user security.

Supabase:

- server-only credential values must remain in Express environment variables;
- service-role or other privileged credentials must not reach React/browser
  code;
- `VITE_*` variables must not contain secrets;
- RLS and server policy must be considered separately;
- public no-login access requires explicitly accepting abuse and exposure risk;
- Express must validate input and narrow database operations.

AI:

- provider key only in a server environment variable;
- never in Git, React, browser code, public responses, or logs;
- `.env` excluded through `.gitignore`;
- `.env.example` contains variable names only.

## 14. Vercel architecture

The proposed architecture is:

```text
Browser
  -> React/Vite static app
  -> /api/* -> Express-compatible Vercel serverless function
```

A proposed future layout:

```text
capstone/
  client/dist/
  server/
  api/
  vercel.json
```

Conceptually:

- Vite builds `capstone/client`.
- `capstone/api/*` imports/exports the Express app for Vercel.
- `/api/*` routes to Express.
- frontend paths use SPA fallback/static serving.

No `vercel.json`, build settings, serverless entry, or deployment configuration
has been created in planning.

## 15. Environment variables

Server-only:

```dotenv
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
AI_PROVIDER_API_KEY=
AI_PROVIDER_API_URL=
AI_MODEL=
NODE_ENV=
```

Optional public frontend API base:

```dotenv
VITE_API_BASE_URL=
```

No actual values.

## 16. Local development

A future local setup may use:

- React/Vite dev server;
- Express local server;
- API proxy in development or a configurable API base;
- fictional Supabase project/data or approved local mock database.

No local or remote database project is being created during planning.

## 17. Testing

- GET list/search.
- GET detail/not-found.
- POST create success.
- POST AI suggest success.
- AI invalid input/provider failure.
- POST invalid input and proposed duplicate/conflict behavior.
- PUT success.
- PUT not-found/invalid input.
- atomic create rollback.
- exactly three application tables.
- no AI suggestion persisted automatically.
- desktop/mobile UI.
- no real personal data.

Bad-input cases are part of `api.http` testing.

## 18. Planning deliverables

The isolated capstone should include or document:

- public GitHub repository;
- live Vercel URL;
- README with SDG and problem;
- `docs/plan.md`;
- `docs/ERD.md`;
- `docs/sample-data.json`;
- `PROMPT_LOG.md`;
- `api.http` test results;
- small commits;
- tag `v0.2.0`;
- 2–3 minute YouTube demo link;
- 60-second lightning demo.

These items are not completed simply because they are listed.

## 19. Decisions requiring approval

1. Instructor acceptance of POST operation dispatch under four routes.
2. Proposed candidate response for `GET /api/orders`.
3. Proposed POST-create candidate/conflict response.
4. Exact customer find/create behavior and duplicate-name policy.
5. Whether customer creation is nested inside `POST /api/orders`.
6. Whether post-create measurement profile updates require a contract amendment.
7. Required versus nullable `pickup_date`.
8. Allowed status values and casing.
9. Allowed garment categories/casing.
10. AI provider/model.
11. PostgreSQL RPC/transaction mechanism.
12. Supabase credential/RLS/public-demo access model.
13. PUT item replacement versus item-by-item update.
14. Monorepo versus separate Vercel projects.
15. Repository/tag timing and demo evidence.
