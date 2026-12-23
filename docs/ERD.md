# Bayotas Tailoring Management System — ERD

> **Separate capstone ERD:** This document covers the broader/full TSMS
> conceptual model. The isolated three-table capstone ERD is
> [`../capstone/docs/ERD.md`](../capstone/docs/ERD.md).

The following is a conceptual ERD for the documented Supabase direction. It
does not mean the current frontend is connected or migrations have been run.

```text
STAFF ||--o{ ACTIVITY_LOG : creates
STAFF ||--o{ ORDER_STATUS_HISTORY : changes
STAFF ||--o{ PAYMENT : records
STAFF ||--o{ RELEASE : releases

CUSTOMER ||--o{ ORDER : places
CUSTOMER ||--o{ CUSTOMER_PHOTO : has

ORDER ||--|{ ORDER_ITEM : contains
ORDER ||--o{ ORDER_TASK : tracks
ORDER ||--o{ PAYMENT : receives
ORDER ||--o{ ORDER_STATUS_HISTORY : has
ORDER ||--o| RELEASE : may_have
ORDER ||--o{ ORDER_PHOTO : has

PAYMENT ||--|| RECEIPT : generates
```

## Core entities

| Entity | Key fields / relationships |
| --- | --- |
| Staff | Auth user ID, name, role, active status, position |
| Customer | Customer number, name, contact number, address, consent fields |
| Order | Order number, customer, order date, pickup date, status, priority |
| Order Item | Order, garment name/category, quantity, unit price |
| Order Task | Order/item scope, task name, assignee, completion state |
| Payment | Order, amount, date/time, method, type, recorder |
| Receipt | Payment/order/customer snapshot, receipt number |
| Release | Order/customer snapshot, released/received names, timestamp, proof |
| Activity Log | Staff snapshot, action, description, related record, timestamp |
| Notification | Source dedupe key, type, title, read/dismiss state |

## Local-storage-to-database mapping

| Current local key | Likely future tables |
| --- | --- |
| `bayotas-tsms.customers.v1` | `customers`, customer photos |
| `bayotas-tsms.orders.v1` | `orders`, `order_items`, `order_tasks`, status history, releases |
| `bayotas-tsms.payments.v1` | `payments`, `receipts` |
| `bayotas-tsms.staff.v1` | `staff` linked to Supabase Auth users |
| `bayotas-tsms.notifications.v1` | notifications or server-generated events |
| `bayotas-tsms.activity-logs.v1` | `activity_logs` |

## Data constraints to retain

- Customer, order, queue, staff, receipt, and release identifiers must remain
  unique.
- Order payment status is derived separately from production status.
- Receipts and releases are immutable snapshots.
- An order release should be allowed only in the Ready state.
- Deletion and status-change rules must be enforced server-side.
- Customer SMS consent and current phone number must be checked immediately
  before any future provider submission.
