# Bayotas TSMS Capstone ERD

The capstone MVP contains exactly three application tables:

```text
CUSTOMERS ||--o{ ORDERS : places
ORDERS    ||--o{ ORDER_ITEMS : contains
```

## Customers

- `id` — UUID, primary key
- `name` — text, not null
- `measurement_profiles` — JSONB, not null, default empty array
- `created_at` — timestamptz, not null
- `updated_at` — timestamptz, not null

`measurement_profiles` stores reusable measurement profiles and all of their
versions. One profile contains a stable `profileId`, a display `name`,
`activeVersion`, and a `versions` array. Each version contains `version`,
`status`, `effectiveAt`, `supersededAt`, and `measurements`.

Example JSONB structure:

```json
[
  {
    "profileId": "f0e04a6a-a2ca-4bb3-b9d5-1ed6b0f4a9ab",
    "name": "Standard",
    "activeVersion": 2,
    "versions": [
      {
        "version": 1,
        "status": "superseded",
        "effectiveAt": "2026-12-20T08:15:00Z",
        "supersededAt": "2026-12-23T07:30:00Z",
        "measurements": {
          "chest": { "value": 98, "unit": "cm" },
          "waist": { "value": 82, "unit": "cm" }
        }
      },
      {
        "version": 2,
        "status": "active",
        "effectiveAt": "2026-12-23T07:30:00Z",
        "supersededAt": null,
        "measurements": {
          "chest": { "value": 100, "unit": "cm" },
          "waist": { "value": 84, "unit": "cm" }
        }
      }
    ]
  }
]
```

Future profile updates are not an approved API feature in the current MVP
contract. If a later contract amendment approves them, versions must use
append/supersede behavior and retain exactly one active version.

## Orders

- `id` — UUID, primary key
- `order_number` — text, unique, not null
- `customer_id` — UUID, foreign key to `customers.id`, not null
- `status` — text, not null
- `order_date` — date, not null
- `pickup_date` — date, nullable unless approved otherwise
- `notes` — text, nullable
- `created_at` — timestamptz, not null
- `updated_at` — timestamptz, not null

## Order items

- `id` — UUID, primary key
- `order_id` — UUID, foreign key to `orders.id`, not null
- `garment_description` — text, not null
- `garment_category` — text, not null
- `quantity` — positive integer, not null
- `measurement_snapshot` — JSONB, nullable
- `created_at` — timestamptz, not null
- `updated_at` — timestamptz, not null

`measurement_snapshot` is an immutable historical copy, not a live reference
to `customers.measurement_profiles`. It records the capture timestamp,
customer, profile, profile name, exact profile version, and copied
measurements used for the order item.

```json
{
  "capturedAt": "2026-12-20T09:00:00Z",
  "customerId": "22222222-2222-4222-8222-222222222222",
  "profileId": "f0e04a6a-a2ca-4bb3-b9d5-1ed6b0f4a9ab",
  "profileName": "Standard",
  "profileVersion": 1,
  "measurements": {
    "chest": { "value": 98, "unit": "cm" },
    "waist": { "value": 82, "unit": "cm" }
  }
}
```

Updating or superseding a reusable customer profile must not rewrite existing
order-item snapshots.

No staff, payment, receipt, SMS, notification, authentication, separate
measurement, or other application table is planned.
