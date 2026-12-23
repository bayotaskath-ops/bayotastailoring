# Bayotas Tailoring Management System

The Bayotas Tailoring Management System provides a responsive dashboard and
local customer management. The dashboard still uses clearly identified
synthetic sample data and is not connected to a database or authentication
provider.

## Capstone context

- **Sustainable Development Goal:** SDG 8 — Decent Work and Economic Growth.
- **Community problem:** local tailoring work is often coordinated through
  disconnected notebooks, chats, and spreadsheets, making production,
  deadlines, balances, handovers, and staff records difficult to organize.
- **Proposed contribution:** a focused management workspace that improves
  recordkeeping and operational visibility for a local tailoring micro/small
  business.

See [`docs/plan.md`](../docs/plan.md), [`docs/ERD.md`](../docs/ERD.md), and
[`docs/sample-data.json`](../docs/sample-data.json) for the initial lab
deliverables.

## Deployment status

No live Vercel URL, public GitHub repository, Supabase project, Express API,
SMS provider, or backend authentication is verified or configured by this
document alone. These items must be created and tested explicitly before they
are reported as complete.

## Run locally

Requirements: Node.js and npm.

```sh
npm install
npm run dev
```

Vite prints the local URL after the development server starts.

## Available checks

```sh
npm run lint
npm run build
```

## Dashboard

- Shop overview metrics, order summaries, customer queue, upcoming deadlines,
  and recent activity.
- Dashboard search filters the queue, deadlines, and activity entries.
- Responsive sidebar navigation supports mobile, tablet, and desktop layouts.
- The sample-data banner clarifies that displayed figures are for preview only.

## Customer management

- Register, search, view, edit, and confirm deletion of customer profiles.
- Customer numbers are generated sequentially (`CUS-0001`, `CUS-0002`, …) and
  their counter is retained after a customer is deleted.
- Customer profiles can include one optional garment reference photo. Images
  are resized in the browser and saved with the local customer record.
- Customer records are stored in this browser's local storage only. They are
  not backed up or synchronized with Supabase or other devices.
- Customer profiles show locally saved orders linked to that customer.

## Order management

- Create, search, edit, track, and delete orders linked to registered customers.
- Order numbers are sequential and never reused. Daily queue numbers use the
  browser's local business date and persist across refreshes.
- Order status history, pickup dates, priority, and general instructions are
  saved with each order in a separate local storage record.
- Orders and dashboard order metrics are local to this browser.

## Garment items

- Orders can contain multiple garment items with category or custom name,
  design details, quantity, fabric, color, instructions, and PHP unit pricing.
- Per-item measurements support the common tailoring labels, additional custom
  labels, and centimeters or inches. Adding or changing a garment category
  does not clear existing measurements.
- Multiple reference photos can be attached to a garment. Supported raster
  images are resized to at most 1200 pixels and compressed to JPEG before
  being saved. Each garment supports up to five photos, with a 10 MB upload
  limit and a 300 KB compressed data-URL limit per photo.
- Item subtotals and order garment totals are calculated from quantity and unit
  price. Payment tracking is handled separately.
- Orders continue to use the `bayotas-tsms.orders.v1` localStorage key and
  envelope. Garment information is stored as an optional `items` array on each
  order; each item contains its own `measurements` and `photos` arrays. Older
  Older orders without `items` remain readable as having no garment items;
  they are not rewritten during loading and can be edited to add garments.
- The stored shape is:

  ```js
  {
    version: 1,
    nextSequence: 1,
    queueCounters: { "YYYY-MM-DD": 1 },
    orders: [{
      orderId: "BT-0001",
      // Other order fields stay on this record.
      items: [{
        itemId: "garment-local-id",
        category: "Polo",
        customName: "",
        quantity: 1,
        unitPrice: 1250.5,
        measurements: [{
          measurementId: "measurement-local-id",
          label: "Chest/Bust",
          value: 98,
          unit: "cm"
        }],
        photos: [{
          photoId: "photo-local-id",
          name: "reference.jpg",
          dataUrl: "data:image/jpeg;base64,..."
        }]
      }]
    }]
  }
  ```

  Item subtotals and order totals are calculated when needed; they are not
  separately stored.
- A storage quota error is reported without replacing the existing saved order
  data. Remove photos or free browser storage before retrying if this occurs.

## Production tracking

- Every new order receives a nine-task checklist covering measurements, fabric,
  cutting, sewing, fitting, adjustments, final inspection, and pickup
  preparation. Older orders without checklist data receive the same stable
  defaults when loaded; loading does not rewrite their saved records.
- Tasks include completion state, timestamp, a locally entered responsible
  name (defaulting to `Local user`), and optional remarks. Completed tasks can
  be reopened. Custom tasks can be assigned to the whole order or to one
  existing garment item; order-wide work and garment-specific work remain in
  separate groups.
- Each task can be renamed, and all task removal requires confirmation.
  Removing a garment keeps its associated tasks by moving them to the
  order-wide checklist instead of deleting task history.
- Progress is calculated from the current task list and shown in order details,
  the order directory, and the production board. Starting a task on a
  `Received` order moves it to `In Progress`. An order cannot newly be marked
  `Ready` until all checklist tasks are complete. Reopening work on a `Ready`
  order moves it back to `In Progress`; each status transition is added to the
  existing status history.
- The production board groups active orders into Not Started, In Progress,
  Awaiting Final Inspection, and Ready for Pickup, with search, priority, group,
  and pickup-date filters. Collected and Cancelled orders are excluded.
- Dashboard order, production, final-inspection, ready, and overdue metrics use
  local order/checklist data. Other dashboard figures remain labeled sample
  data. Production tracking does not change payment information.
- Production tasks are stored in the existing `bayotas-tsms.orders.v1` order
  records as an optional `productionTasks` array. The storage envelope version,
  existing order fields, customer records, and reference-number counters stay
  unchanged. Invalid task data and storage quota errors are reported without
  overwriting saved orders.
- Staff names are local text entries only; they are not authenticated accounts
  and do not provide an audit identity. Records remain on this browser and are
  not synchronized to other devices.

## Payments and receipts

- Record multiple Cash, GCash, Bank Transfer, or Other payments against an
  order. Each payment includes a date and time, payment type, optional remarks,
  and a locally entered recorder name. Payment records are append-only in the
  application; the UI does not edit or delete issued payments.
- Amounts are normalized to integer centavos for calculations. Total paid is
  the sum of the payment history, and the remaining balance is the current
  garment total minus that sum. New payments must be greater than zero and
  cannot exceed the remaining balance. Payment status (Unpaid, Partially Paid,
  or Fully Paid) is separate from production status.
- Each saved payment receives a sequential `RCPT-0001` receipt number. Its
  receipt stores a snapshot of the customer, order, garment items, totals, and
  transaction details as they existed when the payment was recorded. Reopening
  or printing the receipt uses that snapshot and does not create another
  payment. Browser printing can also save a PDF using the browser's print
  dialog.
- The order details page shows a payment form and chronological history. The
  Payments navigation page and dashboard show actual payment totals, balances,
  and order counts. Customer profiles and the order directory show each
  order's payment status and balance.
- Payment data uses the separate `bayotas-tsms.payments.v1` localStorage key.
  Its envelope stores a monotonically increasing receipt counter and the
  append-only payment list. Existing orders are not rewritten when loaded and
  initially show Unpaid because they have no payment records.
- Orders with recorded payments cannot be deleted in the application, so their
  receipts remain associated with the order. There is no reversal or
  correction workflow yet. If an order total is later reduced below the
  historical amount paid, the computed balance is shown as a credit; existing
  payments and issued receipt snapshots remain unchanged.
- Payment data is stored in this browser only. It is not a cloud database,
  synchronized, or protected by authentication. Recorder names are local text,
  not authenticated staff identities. Clearing browser data can remove payment
  history and receipt counters.

## Order release and handover

- An order can be released only while its status is `Ready`. The handover
  confirmation records the releasing person and receiving person separately,
  the receiving-person type (Customer or Authorized Representative),
  order/customer/queue details, garment names and quantities, release and
  record timestamps, optional remarks, and optional proof-of-release photo.
- The operator reviews the details and explicitly confirms the handover. If an
  outstanding balance exists, the due amount is shown and must be acknowledged
  before release. Collection does not create a payment or receipt and does not
  change payment history.
- A successful release appends a `Collected` entry to the existing order status
  history and saves an immutable snapshot in that order's optional
  `releaseHistory` array. The snapshot remains available if customer or garment
  details are later edited. Orders with a handover record cannot be deleted or
  returned to production through the status controls.
- Release snapshots are committed together with the `Collected` status in one
  `bayotas-tsms.orders.v1` localStorage write. Legacy orders without release
  history remain valid. Invalid/corrupted release data and storage quota errors
  are reported without overwriting existing order, payment, or release data.
- Proof photos use the existing image-resizing helper and are limited to
  300 KB after compression. Photos are optional and remain subject to browser
  localStorage capacity.
- Customer names are prefilled for customer collection but may be corrected.
  Authorized representatives require a separate full name.
- Customer profiles show the collection date and received-by name for collected
  orders.
- Releasing staff names are local text only, not authenticated staff identities.
  Release data is not synchronized to other devices. The dashboard's existing
  Collected order count reflects handovers completed through this workflow.

## Staff management and permissions

- Staff management uses the `bayotas-tsms.staff.v1` localStorage envelope and
  creates permanent sequential `STAFF-0001`, `STAFF-0002`, ... IDs. Staff IDs
  are preserved after deactivation or deletion.
- The owner record remains active and protected from role changes,
  deactivation, and deletion. Owner and Staff roles use centralized permission
  identifiers in `staffPermissions.js`; UI controls and workflow handlers check
  these permissions before restricted actions execute.
- The default owner profile is Alma Bayotas. Older seeded Mark Bayotas owner
  profiles are renamed on load without changing the owner ID, staff counters,
  or historical payment, release, and activity snapshots.
- The active-user selector is a clearly labeled local demo identity switcher.
  The selected active staff ID is persisted separately and inactive or missing
  accounts fall back to the owner account. This is not authentication or a
  security boundary.
- Production task completion/reopening, payment recording, order releases, and
  relevant order status changes capture staff ID, name, and role snapshots
  where the existing data shape safely supports attribution. Older records
  remain readable and historical values are not rewritten.
- Staff data remains browser-local and is not synchronized between devices.
  Clearing browser data or opening another browser can remove or hide staff
  accounts and active-user selections.

## Reports, notifications, and activity logs

- Reports use real customers, orders, payments, and releases from browser
  localStorage. Date filters cover today, week, month, year, and custom ranges.
  CSV export and browser print output use the selected report period.
- Notifications are generated locally from order, pickup, payment, and release
  records. They are deduplicated by record/event key and persist read/unread
  state. Internal notifications do not send SMS and are not synchronized.
- Activity logs are append-only, read-only local timeline entries. They capture
  staff ID, name, role, action, description, related record ID, and timestamp.
  Owner access is enforced through the existing permission configuration.
- Notifications use `bayotas-tsms.notifications.v1` and
  `bayotas-tsms.activity-logs.v1`. Malformed or unsupported envelopes are
  reported and not silently overwritten. Storage quota errors are shown.
- Local notifications and reports remain browser-specific. Clearing browser
  data or changing browsers/devices can remove records. SMS gateway integration
  will require a future backend or external service and is not implemented.

## Theme and responsive operations

- The application provides a persistent Light/Dark theme switch in the top
  navigation and the Settings Appearance section. The setting uses
  `bayotas-tsms.theme.v1` and falls back safely to light mode.
- Dark mode covers shared surfaces, cards, forms, dialogs, tables, reports,
  notifications, activity logs, and the existing gold accent system.
- Responsive layouts are designed for desktop, laptop, tablet, 390px mobile,
  and 320px small-mobile widths. The application should not intentionally
  introduce horizontal page scrolling.
- CSV export remains browser-local and is only considered successful after an
  actual browser download can be verified. Browser-local storage is not
  synchronized between devices and does not provide server-side security.

## Configuration and limitations

The customer directory uses local browser storage as a temporary development
implementation; it is not a cloud database and is not protected by user
authentication. Clearing browser data or changing browsers/devices can remove
or hide these records. Clothing photos are resized before saving, but browser
storage is limited; save errors are shown if there is not enough space.
Corrupted or unsupported data is reported and is not silently overwritten.

No Supabase, authentication, SMS, or backend configuration is required for
this dashboard, customer, order, production, payment, receipt, and handover
preview. Order, production, payment, and release figures use local records;
other dashboard figures remain sample data. Do not use the sample figures as
live shop records.

Payments were validated with `npm run lint`, `npm run build`, and browser checks
on an isolated preview origin. The checks covered payment entry and balances,
invalid and excessive amounts, receipt snapshots and printing, dashboard and
customer summaries, persistence, corrupted data, storage quota handling, and
responsive layouts. Synthetic test records were removed after testing; order,
customer, and receipt counters were not reset.

Order release was validated with `npm run lint`, `npm run build`, and isolated
browser checks for eligibility, cancellation, confirmation, status-history
preservation, payment independence, release persistence, proof-photo handling,
corrupt data, storage quota errors, and mobile/desktop layouts. Synthetic
records were removed without resetting order, customer, queue, or receipt
counters.

The database schema and Supabase installation steps are documented in
[`database/schema.sql`](../database/schema.sql) and
[`docs/supabase-setup.md`](../docs/supabase-setup.md). The SQL has not been run
against a Supabase project.
