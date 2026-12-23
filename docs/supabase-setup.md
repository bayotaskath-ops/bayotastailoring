# Supabase setup

The database schema is prepared locally in [`database/schema.sql`](../database/schema.sql).
It has **not** been run against a Supabase project, and this repository does not
contain Supabase credentials or a configured connection.

## 1. Create a Supabase project

1. Sign in to [Supabase](https://supabase.com/) and create a new project for
   Bayotas Tailoring.
2. Choose a strong database password and save it in a password manager. Do not
   put it in this repository or send it in chat.
3. Choose a region near the shop and customers (for example, Singapore if it is
   available for the project).
4. Wait for the database to finish provisioning.

## 2. Execute the schema

1. Open the new project in the Supabase Dashboard.
2. Open **SQL Editor** and create a new query.
3. Open `database/schema.sql` in this repository and copy its complete contents
   into the query editor.
4. Run it once. The script runs in a transaction; if an error is reported,
   resolve it before continuing and confirm the transaction did not partially
   apply.
5. The script creates the private `order-photos` Storage bucket and its
   authenticated staff policies, as well as the database tables, triggers,
   helper functions, grants, and RLS policies.

This is an initial-install script, not a repeatable migration. Run it only once
in a new project. For a database that already contains Bayotas data, do not
rerun it; review and apply a deliberate migration instead.

## 3. Create and register the first owner

The schema intentionally does not create an account or grant owner access
automatically.

1. In Supabase, open **Authentication → Users** and invite or create the
   owner's Auth user.
2. Copy that Auth user's UUID.
3. In **SQL Editor**, run the following after replacing the two placeholders:

```sql
insert into public.staff (
  id,
  full_name,
  role,
  can_manage_payments,
  can_release_orders
)
values (
  'AUTH_USER_UUID'::uuid,
  'OWNER_FULL_NAME',
  'owner',
  true,
  true
);
```

Run this bootstrap statement in the Supabase SQL Editor as the project
administrator. Normal client sessions cannot create the first owner. Additional
staff need both a Supabase Auth account and a corresponding `public.staff` row.

## 4. Verify the installation

In SQL Editor, check that the expected tables have RLS enabled:

```sql
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'customers',
    'daily_queue',
    'orders',
    'order_items',
    'order_photos',
    'order_tasks',
    'payments',
    'receipts',
    'order_handover',
    'staff',
    'sms_notifications',
    'activity_logs',
    'order_status_history'
  )
order by tablename;
```

Every listed row should have `rowsecurity = true`. Check that the photo bucket
is private:

```sql
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'order-photos';
```

`public` should be `false`. The schema creates no sample records. Before
connecting an application, test sign-in and RLS with a real owner account and a
staff account that has limited permissions.

## Database design notes

- Customer (`CUS-`), order (`BT-`), receipt (`RCP-`), and per-Manila-business-day
  queue (`Q-`) references are allocated by a private counter table using atomic
  upserts. Uniqueness constraints provide a second line of defense.
- `orders.production_status` tracks garment production/release. Payment status
  is derived separately in `public.order_financials` from append-only payment
  rows; the database does not mark an order paid when it becomes ready.
- Payment triggers lock the order before checking its balance, update totals
  from line items, and create receipt snapshots in the same transaction.
  Authenticated users cannot update or delete payments or receipts.
- Ready transitions generate completion-slip snapshots. Snapshots retain the
  customer/order/item/financial details as they were at issue time.
- Releasing an order must use `public.release_order(...)`; the function checks
  staff release permission, records the authenticated staff member, and moves
  the order to `collected` atomically.
- All staff may read operational customer/order data. Only an owner can manage
  staff or delete customer/photo records. Payment entry is restricted to the
  owner or staff explicitly allowed by `can_manage_payments`; order release is
  restricted to the owner or staff explicitly allowed by `can_release_orders`.
- Phone numbers are normalized and indexed for later duplicate review, but are
  not unique: families may legitimately share a number. The future customer
  interface should show possible matches and require staff confirmation.
- SMS consent is recorded with its source and timestamp. Changing a customer's
  phone number revokes the existing consent; staff must record consent again
  separately for the new number. SMS history stores the registered number and
  initiating staff account, and the sender must verify current consent and
  number immediately before provider submission.
- `order-photos` accepts JPEG, PNG, and WebP files up to 10 MiB. Object paths
  must be under `orders/<order-uuid>/...`; normal staff can read/upload them,
  while deletion is owner-only. Use non-upsert storage uploads with unique
  object names.
- SMS rows cannot be queued unless customer consent is recorded. The future
  backend must check current consent immediately before contacting a provider;
  no SMS provider or sending service is configured by this schema.
- `service_role` is not intended for browser use. The grants in this schema
  restrict it to the reads and SMS-history writes needed by a trusted backend.
  Never expose a service-role key in the frontend.

## Not included in this setup

No Supabase project is connected, no application environment variables are
configured, and no frontend authentication, backend API, SMS gateway, or live
data has been implemented or tested.
