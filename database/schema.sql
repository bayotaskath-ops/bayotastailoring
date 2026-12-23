-- Bayotas Tailoring Management System
-- Run once in the SQL Editor of a new Supabase project.
-- This file creates schema objects only; it inserts no users or sample records.

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create type public.staff_role as enum ('owner', 'staff');
create type public.production_status as enum (
  'received',
  'in_progress',
  'ready',
  'collected',
  'cancelled'
);
create type public.queue_status as enum ('scheduled', 'arrived', 'completed', 'cancelled');
create type public.payment_method as enum (
  'cash',
  'bank_transfer',
  'gcash',
  'card',
  'other'
);
create type public.receipt_type as enum ('payment', 'completion');
create type public.sms_status as enum ('queued', 'sending', 'sent', 'failed');

create table public.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  role public.staff_role not null default 'staff',
  can_manage_payments boolean not null default false,
  can_release_orders boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  customer_number text not null unique,
  full_name text not null check (length(btrim(full_name)) between 1 and 160),
  contact_number text not null check (length(btrim(contact_number)) between 3 and 40),
  phone_normalized text,
  address text not null check (length(btrim(address)) between 1 and 1000),
  sms_consent boolean not null default false,
  sms_consent_updated_at timestamptz,
  sms_consent_source text check (
    sms_consent_source is null or length(btrim(sms_consent_source)) between 1 and 120
  ),
  created_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.daily_queue (
  id uuid primary key default gen_random_uuid(),
  business_date date not null,
  queue_number text not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  visit_note text check (visit_note is null or length(visit_note) <= 500),
  status public.queue_status not null default 'scheduled',
  created_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_queue_number_per_day unique (business_date, queue_number)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid not null references public.customers(id) on delete restrict,
  production_status public.production_status not null default 'received',
  order_date date not null default (timezone('Asia/Manila', now()))::date,
  requested_pickup_date date,
  intended_use_date date,
  priority text not null default 'normal'
    check (priority in ('low', 'normal', 'high', 'urgent')),
  special_instructions text check (
    special_instructions is null or length(special_instructions) <= 4000
  ),
  total_amount numeric(12, 2) not null default 0 check (total_amount >= 0),
  created_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_pickup_after_order check (
    requested_pickup_date is null or requested_pickup_date >= order_date
  ),
  constraint orders_intended_use_after_order check (
    intended_use_date is null or intended_use_date >= order_date
  )
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  category text not null check (length(btrim(category)) between 1 and 100),
  description text not null check (length(btrim(description)) between 1 and 1000),
  quantity integer not null check (quantity > 0 and quantity <= 10000),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(14, 2) generated always as (quantity * unit_price) stored,
  fabric_details text check (fabric_details is null or length(fabric_details) <= 2000),
  measurements jsonb not null default '{}'::jsonb
    check (jsonb_typeof(measurements) = 'object'),
  special_instructions text check (
    special_instructions is null or length(special_instructions) <= 2000
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_photos (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  order_item_id uuid references public.order_items(id) on delete restrict,
  storage_path text not null unique check (length(storage_path) <= 512),
  caption text check (caption is null or length(caption) <= 300),
  uploaded_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.order_tasks (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  title text not null check (length(btrim(title)) between 1 and 200),
  sort_order smallint not null default 0,
  is_completed boolean not null default false,
  completed_by uuid references public.staff(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint task_completion_timestamp_consistent check (
    (is_completed and completed_at is not null)
    or (not is_completed and completed_at is null)
  )
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method public.payment_method not null,
  reference_note text check (reference_note is null or length(reference_note) <= 300),
  received_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  receipt_type public.receipt_type not null,
  order_id uuid not null references public.orders(id) on delete restrict,
  payment_id uuid references public.payments(id) on delete restrict,
  business_name_snapshot text not null default 'Bayotas Tailoring',
  customer_name_snapshot text not null,
  customer_contact_snapshot text not null,
  order_number_snapshot text not null,
  items_snapshot jsonb not null check (jsonb_typeof(items_snapshot) = 'array'),
  total_amount_snapshot numeric(12, 2) not null check (total_amount_snapshot >= 0),
  transaction_amount numeric(12, 2),
  amount_paid_snapshot numeric(12, 2) not null check (amount_paid_snapshot >= 0),
  remaining_balance_snapshot numeric(12, 2) not null
    check (remaining_balance_snapshot >= 0),
  payment_status_snapshot text not null
    check (payment_status_snapshot in ('unpaid', 'partial', 'paid')),
  transaction_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint receipt_payment_shape check (
    (receipt_type = 'payment' and payment_id is not null
      and transaction_amount is not null and transaction_amount > 0)
    or
    (receipt_type = 'completion' and payment_id is null and transaction_amount is null)
  )
);

create table public.order_handover (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  released_by uuid not null references public.staff(id) on delete restrict,
  released_by_name_snapshot text not null,
  received_by_name text not null check (
    length(btrim(received_by_name)) between 1 and 160
  ),
  released_at timestamptz not null default now(),
  signature_object_path text check (
    signature_object_path is null or length(signature_object_path) <= 512
  ),
  proof_photo_path text check (proof_photo_path is null or length(proof_photo_path) <= 512),
  remarks text check (remarks is null or length(remarks) <= 2000),
  created_at timestamptz not null default now()
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  old_status public.production_status,
  new_status public.production_status not null,
  changed_by uuid references public.staff(id) on delete set null,
  changed_at timestamptz not null default now(),
  constraint status_history_initial_state check (
    old_status is not null or new_status = 'received'
  )
);

create table public.sms_notifications (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  order_id uuid references public.orders(id) on delete restrict,
  notification_type text not null check (
    notification_type in (
      'order_confirmation',
      'deadline_reminder',
      'order_ready',
      'payment_confirmation',
      'other'
    )
  ),
  phone_number_snapshot text not null check (
    length(btrim(phone_number_snapshot)) between 3 and 40
  ),
  message_body text not null check (length(btrim(message_body)) between 1 and 1600),
  provider text check (provider is null or length(provider) <= 80),
  provider_message_id text check (
    provider_message_id is null or length(provider_message_id) <= 200
  ),
  status public.sms_status not null default 'queued',
  error_message text check (error_message is null or length(error_message) <= 1000),
  requested_by uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.staff(id) on delete set null,
  action text not null check (length(btrim(action)) between 1 and 100),
  entity_type text not null check (length(btrim(entity_type)) between 1 and 80),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create table private.reference_counters (
  counter_key text primary key,
  last_value bigint not null check (last_value > 0)
);

create unique index receipts_one_per_payment
  on public.receipts (payment_id)
  where payment_id is not null;
create index customers_phone_normalized_idx on public.customers (phone_normalized);
create index customers_name_idx on public.customers (lower(full_name));
create index daily_queue_customer_date_idx
  on public.daily_queue (customer_id, business_date desc);
create index orders_customer_created_idx on public.orders (customer_id, created_at desc);
create index orders_status_pickup_idx
  on public.orders (production_status, requested_pickup_date);
create index orders_intended_use_idx on public.orders (intended_use_date);
create index order_items_order_idx on public.order_items (order_id, created_at);
create index order_photos_order_idx on public.order_photos (order_id, created_at);
create index order_photos_item_idx on public.order_photos (order_item_id)
  where order_item_id is not null;
create index order_tasks_order_sort_idx on public.order_tasks (order_id, sort_order);
create index payments_order_created_idx on public.payments (order_id, created_at desc);
create index receipts_order_created_idx on public.receipts (order_id, created_at desc);
create index handover_released_at_idx on public.order_handover (released_at desc);
create index status_history_order_changed_idx
  on public.order_status_history (order_id, changed_at desc);
create index sms_customer_created_idx on public.sms_notifications (customer_id, created_at desc);
create index sms_status_created_idx on public.sms_notifications (status, created_at);
create index activity_created_idx on public.activity_logs (created_at desc);
create index activity_entity_idx on public.activity_logs (entity_type, entity_id, created_at desc);

create function private.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = (select auth.uid())
      and s.is_active
  );
$$;

create function private.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = (select auth.uid())
      and s.is_active
      and s.role = 'owner'
  );
$$;

create function private.can_manage_payments()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = (select auth.uid())
      and s.is_active
      and (s.role = 'owner' or s.can_manage_payments)
  );
$$;

create function private.can_release_orders()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff s
    where s.id = (select auth.uid())
      and s.is_active
      and (s.role = 'owner' or s.can_release_orders)
  );
$$;

create function private.next_reference(p_counter_key text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next bigint;
begin
  insert into private.reference_counters as counters (counter_key, last_value)
  values (p_counter_key, 1)
  on conflict (counter_key)
  do update set last_value = counters.last_value + 1
  returning last_value into v_next;

  return v_next;
end;
$$;

create function private.format_reference(p_prefix text, p_value bigint, p_width integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select p_prefix || lpad(p_value::text, greatest(p_width, length(p_value::text)), '0');
$$;

create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.normalize_phone(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(
    case
      when length(v_digits) = 12 and left(v_digits, 2) = '63'
        then '0' || substring(v_digits from 3)
      when length(v_digits) = 10
        then '0' || v_digits
      else v_digits
    end,
    ''
  )
  from (
    select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as v_digits
  ) normalized;
$$;

create function private.prepare_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.customer_number := private.format_reference(
      'CUS-',
      private.next_reference('customers'),
      4
    );
    new.created_by := auth.uid();
  else
    new.customer_number := old.customer_number;
    new.created_by := old.created_by;
  end if;

  if tg_op = 'UPDATE' and old.contact_number is distinct from new.contact_number then
    new.sms_consent := false;
    new.sms_consent_updated_at := now();
    new.sms_consent_source := 'phone_changed';
  end if;

  new.phone_normalized := private.normalize_phone(new.contact_number);

  if tg_op = 'INSERT' then
    if new.sms_consent then
      if new.sms_consent_source is null then
        raise exception 'Record the source of customer SMS consent'
          using errcode = '23514';
      end if;
      new.sms_consent_updated_at := now();
    else
      new.sms_consent_updated_at := null;
      new.sms_consent_source := null;
    end if;
  elsif new.sms_consent is distinct from old.sms_consent then
    new.sms_consent_updated_at := now();
    if new.sms_consent and new.sms_consent_source is null then
      raise exception 'Record the source of customer SMS consent'
        using errcode = '23514';
    end if;
    if not new.sms_consent then
      new.sms_consent_source := coalesce(new.sms_consent_source, 'customer_revoked');
    end if;
  else
    if old.contact_number is not distinct from new.contact_number then
      new.sms_consent_updated_at := old.sms_consent_updated_at;
    end if;
    if new.sms_consent and new.sms_consent_source is null then
      new.sms_consent_source := old.sms_consent_source;
    end if;
  end if;

  return new;
end;
$$;

create function private.prepare_queue_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date_key text;
begin
  if tg_op = 'INSERT' then
    new.business_date := (timezone('Asia/Manila', now()))::date;
    v_date_key := to_char(new.business_date, 'YYYYMMDD');
    new.queue_number := private.format_reference(
      'Q-',
      private.next_reference('daily_queue:' || v_date_key),
      3
    );
    new.created_by := auth.uid();
  else
    new.business_date := old.business_date;
    new.queue_number := old.queue_number;
    new.created_by := old.created_by;
  end if;

  return new;
end;
$$;

create function private.prepare_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.order_number := private.format_reference(
      'BT-',
      private.next_reference('orders'),
      4
    );
    new.production_status := 'received';
    new.total_amount := 0;
    new.created_by := auth.uid();
  else
    new.order_number := old.order_number;
    new.created_by := old.created_by;

    if new.production_status is distinct from old.production_status then
      if not (
        (old.production_status = 'received'
          and new.production_status in ('in_progress', 'cancelled'))
        or (old.production_status = 'in_progress'
          and new.production_status in ('ready', 'cancelled'))
        or (old.production_status = 'ready'
          and new.production_status in ('in_progress', 'collected', 'cancelled'))
      ) then
        raise exception 'Invalid production status transition: % to %',
          old.production_status, new.production_status
          using errcode = '23514';
      end if;

      if new.production_status = 'collected'
        and not exists (
          select 1 from public.order_handover h where h.order_id = old.id
        )
      then
        raise exception 'An authorized handover record is required before collection'
          using errcode = '23514';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create function private.guard_order_item_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_order_total numeric(12, 2);
  v_paid numeric(12, 2);
  v_delta numeric(14, 2);
begin
  if tg_op = 'UPDATE' and new.order_id <> old.order_id then
    raise exception 'Move an item by deleting it and adding it to the other order'
      using errcode = '23514';
  end if;

  v_order_id := case when tg_op = 'DELETE' then old.order_id else new.order_id end;

  select o.total_amount
  into v_order_total
  from public.orders o
  where o.id = v_order_id
  for update;

  if not found then
    raise exception 'Order does not exist' using errcode = '23503';
  end if;

  select coalesce(sum(p.amount), 0)
  into v_paid
  from public.payments p
  where p.order_id = v_order_id;

  if tg_op = 'INSERT' then
    v_delta := new.quantity * new.unit_price;
  elsif tg_op = 'DELETE' then
    v_delta := -old.line_total;
  else
    v_delta := (new.quantity * new.unit_price) - old.line_total;
  end if;

  if v_order_total + v_delta < v_paid then
    raise exception 'Order changes cannot reduce the total below payments already recorded'
      using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create function private.refresh_order_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
begin
  v_order_id := case when tg_op = 'DELETE' then old.order_id else new.order_id end;

  update public.orders o
  set total_amount = coalesce(
    (select sum(i.line_total) from public.order_items i where i.order_id = v_order_id),
    0
  )
  where o.id = v_order_id;

  return null;
end;
$$;

create function private.prepare_order_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_active_staff() then
    raise exception 'Active staff membership is required to attach order photos'
      using errcode = '42501';
  end if;

  if new.storage_path !~ (
    '^orders/' || new.order_id::text || '/[A-Za-z0-9][A-Za-z0-9._-]{0,199}$'
  )
    or new.storage_path ~ '(^|/)\.\.?(/|$)'
  then
    raise exception 'Photo paths must be inside orders/<order-id>/'
      using errcode = '23514';
  end if;

  if not exists (
    select 1
    from storage.objects so
    where so.bucket_id = 'order-photos'
      and so.name = new.storage_path
  ) then
    raise exception 'Upload the photo to the private order-photos bucket first'
      using errcode = '23514';
  end if;

  if new.order_item_id is not null and not exists (
    select 1
    from public.order_items i
    where i.id = new.order_item_id
      and i.order_id = new.order_id
  ) then
    raise exception 'Photo item must belong to the selected order'
      using errcode = '23514';
  end if;

  new.uploaded_by := auth.uid();
  return new;
end;
$$;

create function private.prepare_order_task()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.completed_by := null;
    new.completed_at := null;
  elsif new.is_completed is distinct from old.is_completed then
    if new.is_completed then
      new.completed_by := auth.uid();
      new.completed_at := now();
    else
      new.completed_by := null;
      new.completed_at := null;
    end if;
  else
    new.completed_by := old.completed_by;
    new.completed_at := old.completed_at;
  end if;

  return new;
end;
$$;

create function private.guard_payment_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total numeric(12, 2);
  v_paid numeric(12, 2);
  v_status public.production_status;
begin
  if auth.uid() is null or not private.can_manage_payments() then
    raise exception 'An authorized staff account is required to record payments'
      using errcode = '42501';
  end if;

  select o.total_amount, o.production_status
  into v_total, v_status
  from public.orders o
  where o.id = new.order_id
  for update;

  if not found then
    raise exception 'Order does not exist' using errcode = '23503';
  end if;
  if v_status = 'cancelled' then
    raise exception 'Payments cannot be recorded against a cancelled order'
      using errcode = '23514';
  end if;

  select coalesce(sum(p.amount), 0)
  into v_paid
  from public.payments p
  where p.order_id = new.order_id;

  if new.amount > v_total - v_paid then
    raise exception 'Payment exceeds the remaining order balance'
      using errcode = '23514';
  end if;

  new.received_by := auth.uid();
  return new;
end;
$$;

create function private.insert_receipt(
  p_order_id uuid,
  p_receipt_type public.receipt_type,
  p_payment_id uuid,
  p_transaction_amount numeric
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_customer public.customers%rowtype;
  v_paid numeric(12, 2);
  v_receipt_id uuid;
  v_payment_status text;
  v_items jsonb;
begin
  select o.* into v_order
  from public.orders o
  where o.id = p_order_id;

  if not found then
    raise exception 'Cannot create a receipt for a missing order'
      using errcode = '23503';
  end if;

  select c.* into v_customer
  from public.customers c
  where c.id = v_order.customer_id;

  select coalesce(sum(p.amount), 0)
  into v_paid
  from public.payments p
  where p.order_id = p_order_id;

  v_payment_status := case
    when v_order.total_amount > 0 and v_paid = v_order.total_amount then 'paid'
    when v_paid > 0 then 'partial'
    else 'unpaid'
  end;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'category', i.category,
        'description', i.description,
        'quantity', i.quantity,
        'unit_price', i.unit_price,
        'line_total', i.line_total
      )
      order by i.created_at, i.id
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items i
  where i.order_id = p_order_id;

  insert into public.receipts (
    receipt_number,
    receipt_type,
    order_id,
    payment_id,
    customer_name_snapshot,
    customer_contact_snapshot,
    order_number_snapshot,
    items_snapshot,
    total_amount_snapshot,
    transaction_amount,
    amount_paid_snapshot,
    remaining_balance_snapshot,
    payment_status_snapshot
  )
  values (
    private.format_reference('RCP-', private.next_reference('receipts'), 4),
    p_receipt_type,
    v_order.id,
    p_payment_id,
    v_customer.full_name,
    v_customer.contact_number,
    v_order.order_number,
    v_items,
    v_order.total_amount,
    p_transaction_amount,
    v_paid,
    greatest(v_order.total_amount - v_paid, 0),
    v_payment_status
  )
  returning id into v_receipt_id;

  return v_receipt_id;
end;
$$;

create function private.prepare_sms_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consent boolean;
  v_contact_number text;
begin
  if tg_op = 'UPDATE' then
    new.customer_id := old.customer_id;
    new.order_id := old.order_id;
    new.notification_type := old.notification_type;
    new.phone_number_snapshot := old.phone_number_snapshot;
    new.message_body := old.message_body;
    new.requested_by := old.requested_by;
    new.created_at := old.created_at;
  end if;

  select c.sms_consent, c.contact_number
  into v_consent, v_contact_number
  from public.customers c
  where c.id = new.customer_id;

  if not found then
    raise exception 'SMS recipient customer does not exist' using errcode = '23503';
  end if;

  if tg_op = 'INSERT' and new.status <> 'queued' then
    raise exception 'SMS notifications must be queued before they are sent'
      using errcode = '23514';
  end if;

  if tg_op = 'UPDATE' then
    if old.status is distinct from new.status and not (
      (old.status = 'queued' and new.status in ('sending', 'failed'))
      or (old.status = 'sending' and new.status in ('sent', 'failed'))
      or (old.status = 'failed' and new.status = 'queued')
    ) then
      raise exception 'Invalid SMS status transition: % to %', old.status, new.status
        using errcode = '23514';
    end if;

    if new.status in ('queued', 'sending')
      and private.normalize_phone(old.phone_number_snapshot)
        is distinct from private.normalize_phone(v_contact_number)
    then
      raise exception 'Customer phone changed; create a new notification for the current number'
        using errcode = '23514';
    end if;
  end if;

  if new.order_id is not null and not exists (
    select 1
    from public.orders o
    where o.id = new.order_id
      and o.customer_id = new.customer_id
  ) then
    raise exception 'SMS order must belong to the selected customer'
      using errcode = '23514';
  end if;

  if new.status in ('queued', 'sending') and not v_consent then
    raise exception 'Customer SMS consent is required before queueing or sending'
      using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.requested_by := auth.uid();
    elsif new.requested_by is not null and not exists (
      select 1 from public.staff s where s.id = new.requested_by and s.is_active
    ) then
      raise exception 'SMS requester must be an active staff account'
        using errcode = '23514';
    end if;
    new.phone_number_snapshot := v_contact_number;
    new.sent_at := null;
  elsif old.status is distinct from new.status and new.status = 'sent' then
    new.sent_at := now();
  else
    new.sent_at := old.sent_at;
  end if;

  return new;
end;
$$;

create function private.insert_activity_log(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb default '{}'::jsonb,
  p_actor_id uuid default auth.uid()
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.activity_logs (actor_id, action, entity_type, entity_id, details)
  values (p_actor_id, p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

create function private.audit_customer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.insert_activity_log(
      'customer.created', 'customer', new.id, '{}'::jsonb, auth.uid()
    );
    return new;
  end if;

  if old.sms_consent is distinct from new.sms_consent then
    perform private.insert_activity_log(
      'customer.sms_consent_changed',
      'customer',
      new.id,
      jsonb_build_object(
        'consent', new.sms_consent,
        'updated_at', new.sms_consent_updated_at,
        'source', new.sms_consent_source
      ),
      auth.uid()
    );
    return new;
  end if;

  perform private.insert_activity_log(
    'customer.updated', 'customer', new.id, '{}'::jsonb, auth.uid()
  );
  return new;
end;
$$;

create function private.audit_queue_entry()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.insert_activity_log(
      'queue.created',
      'daily_queue',
      new.id,
      jsonb_build_object('business_date', new.business_date, 'queue_number', new.queue_number),
      auth.uid()
    );
  else
    perform private.insert_activity_log(
      'queue.updated', 'daily_queue', new.id, jsonb_build_object('status', new.status), auth.uid()
    );
  end if;
  return new;
end;
$$;

create function private.seed_order_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.order_tasks (order_id, title, sort_order)
  values
    (new.id, 'Confirm measurements', 10),
    (new.id, 'Confirm fabric and design', 20),
    (new.id, 'Cut fabric', 30),
    (new.id, 'Sew garment', 40),
    (new.id, 'Fit and adjust', 50),
    (new.id, 'Final inspection', 60),
    (new.id, 'Prepare for pickup', 70);
  return new;
end;
$$;

create function private.audit_order_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, old_status, new_status, changed_by)
    values (new.id, null, new.production_status, auth.uid());
    perform private.insert_activity_log(
      'order.created', 'order', new.id, jsonb_build_object('order_number', new.order_number), auth.uid()
    );
    return new;
  end if;

  if old.production_status is distinct from new.production_status then
    insert into public.order_status_history (
      order_id, old_status, new_status, changed_by
    )
    values (new.id, old.production_status, new.production_status, auth.uid());
    perform private.insert_activity_log(
      'order.status_changed',
      'order',
      new.id,
      jsonb_build_object(
        'old_status', old.production_status,
        'new_status', new.production_status
      ),
      auth.uid()
    );
  else
    perform private.insert_activity_log(
      'order.updated', 'order', new.id, '{}'::jsonb, auth.uid()
    );
  end if;
  return new;
end;
$$;

create function private.audit_order_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_item_id uuid;
  v_action text;
begin
  if tg_op = 'DELETE' then
    v_order_id := old.order_id;
    v_item_id := old.id;
    v_action := 'order_item.deleted';
  else
    v_order_id := new.order_id;
    v_item_id := new.id;
    v_action := case when tg_op = 'INSERT' then 'order_item.created'
      else 'order_item.updated' end;
  end if;

  perform private.insert_activity_log(
    v_action,
    'order_item',
    v_item_id,
    jsonb_build_object('order_id', v_order_id),
    auth.uid()
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create function private.audit_task_completion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_completed is distinct from new.is_completed then
    perform private.insert_activity_log(
      case when new.is_completed then 'order_task.completed'
        else 'order_task.reopened' end,
      'order_task',
      new.id,
      jsonb_build_object('order_id', new.order_id),
      auth.uid()
    );
  end if;
  return new;
end;
$$;

create function private.audit_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_receipt(new.order_id, 'payment', new.id, new.amount);
  perform private.insert_activity_log(
    'payment.recorded',
    'payment',
    new.id,
    jsonb_build_object('order_id', new.order_id, 'amount', new.amount),
    new.received_by
  );
  return new;
end;
$$;

create function private.audit_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_activity_log(
    'receipt.generated',
    'receipt',
    new.id,
    jsonb_build_object(
      'receipt_number', new.receipt_number,
      'receipt_type', new.receipt_type,
      'order_id', new.order_id
    ),
    auth.uid()
  );
  return new;
end;
$$;

create function private.create_completion_receipt()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_receipt(new.id, 'completion', null, null);
  return new;
end;
$$;

create function private.audit_handover()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_activity_log(
    'order.released',
    'order_handover',
    new.id,
    jsonb_build_object(
      'order_id', new.order_id,
      'received_by_name', new.received_by_name
    ),
    new.released_by
  );
  return new;
end;
$$;

create function private.audit_sms_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.insert_activity_log(
      'sms.queued',
      'sms_notification',
      new.id,
      jsonb_build_object('status', new.status, 'notification_type', new.notification_type),
      new.requested_by
    );
  elsif old.status is distinct from new.status then
    perform private.insert_activity_log(
      'sms.status_changed',
      'sms_notification',
      new.id,
      jsonb_build_object('status', new.status, 'notification_type', new.notification_type),
      new.requested_by
    );
  end if;
  return new;
end;
$$;

create function private.audit_staff_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.insert_activity_log(
    case when tg_op = 'INSERT' then 'staff.created' else 'staff.updated' end,
    'staff',
    new.id,
    jsonb_build_object('role', new.role, 'is_active', new.is_active),
    auth.uid()
  );
  return new;
end;
$$;

create function private.can_access_order_path(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_active_staff()
    and p_name ~* '^orders/[0-9a-f-]{36}/[A-Za-z0-9][A-Za-z0-9._-]{0,199}$'
    and p_name !~ '(^|/)\.\.?(/|$)'
    and exists (
      select 1
      from public.orders o
      where o.id::text = split_part(p_name, '/', 2)
    );
$$;

create function public.release_order(
  p_order_id uuid,
  p_received_by_name text,
  p_signature_object_path text default null,
  p_proof_photo_path text default null,
  p_remarks text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_name text;
  v_handover_id uuid;
begin
  if v_actor is null or not private.can_release_orders() then
    raise exception 'An authorized staff account is required to release orders'
      using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_received_by_name, ''))) not between 1 and 160 then
    raise exception 'Recipient name must be between 1 and 160 characters'
      using errcode = '22023';
  end if;
  if p_remarks is not null and length(p_remarks) > 2000 then
    raise exception 'Remarks cannot exceed 2000 characters' using errcode = '22023';
  end if;

  select s.full_name into v_actor_name
  from public.staff s
  where s.id = v_actor
    and s.is_active;

  perform 1
  from public.orders o
  where o.id = p_order_id
    and o.production_status = 'ready'
  for update;

  if not found then
    raise exception 'Only an order marked ready can be released'
      using errcode = '23514';
  end if;

  if p_signature_object_path is not null and not exists (
    select 1
    from storage.objects so
    where so.bucket_id = 'order-photos'
      and so.name = p_signature_object_path
      and private.can_access_order_path(so.name)
      and split_part(so.name, '/', 2) = p_order_id::text
  ) then
    raise exception 'Signature file must exist in the private order-photos bucket'
      using errcode = '23514';
  end if;

  if p_proof_photo_path is not null and not exists (
    select 1
    from storage.objects so
    where so.bucket_id = 'order-photos'
      and so.name = p_proof_photo_path
      and private.can_access_order_path(so.name)
      and split_part(so.name, '/', 2) = p_order_id::text
  ) then
    raise exception 'Proof photo must exist in the private order-photos bucket'
      using errcode = '23514';
  end if;

  insert into public.order_handover (
    order_id,
    released_by,
    released_by_name_snapshot,
    received_by_name,
    signature_object_path,
    proof_photo_path,
    remarks
  )
  values (
    p_order_id,
    v_actor,
    v_actor_name,
    btrim(p_received_by_name),
    p_signature_object_path,
    p_proof_photo_path,
    p_remarks
  )
  returning id into v_handover_id;

  update public.orders
  set production_status = 'collected'
  where id = p_order_id;

  return v_handover_id;
end;
$$;

create trigger staff_set_updated_at
before update on public.staff
for each row execute function private.set_updated_at();
create trigger staff_audit
after insert or update on public.staff
for each row execute function private.audit_staff_change();

create trigger customers_prepare
before insert or update on public.customers
for each row execute function private.prepare_customer();
create trigger customers_set_updated_at
before update on public.customers
for each row execute function private.set_updated_at();
create trigger customers_audit
after insert or update on public.customers
for each row execute function private.audit_customer();

create trigger daily_queue_prepare
before insert or update on public.daily_queue
for each row execute function private.prepare_queue_entry();
create trigger daily_queue_set_updated_at
before update on public.daily_queue
for each row execute function private.set_updated_at();
create trigger daily_queue_audit
after insert or update on public.daily_queue
for each row execute function private.audit_queue_entry();

create trigger orders_prepare
before insert or update on public.orders
for each row execute function private.prepare_order();
create trigger orders_set_updated_at
before update on public.orders
for each row execute function private.set_updated_at();
create trigger orders_seed_tasks
after insert on public.orders
for each row execute function private.seed_order_tasks();
create trigger orders_audit
after insert or update on public.orders
for each row execute function private.audit_order_change();
create trigger orders_completion_receipt
after update of production_status on public.orders
for each row
when (
  old.production_status is distinct from new.production_status
  and new.production_status = 'ready'
)
execute function private.create_completion_receipt();

create trigger order_items_guard
before insert or update or delete on public.order_items
for each row execute function private.guard_order_item_change();
create trigger order_items_set_updated_at
before update on public.order_items
for each row execute function private.set_updated_at();
create trigger order_items_refresh_total
after insert or update or delete on public.order_items
for each row execute function private.refresh_order_total();
create trigger order_items_audit
after insert or update or delete on public.order_items
for each row execute function private.audit_order_item();

create trigger order_photos_prepare
before insert on public.order_photos
for each row execute function private.prepare_order_photo();

create trigger order_tasks_prepare
before insert or update on public.order_tasks
for each row execute function private.prepare_order_task();
create trigger order_tasks_set_updated_at
before update on public.order_tasks
for each row execute function private.set_updated_at();
create trigger order_tasks_audit
after update on public.order_tasks
for each row execute function private.audit_task_completion();

create trigger payments_guard
before insert on public.payments
for each row execute function private.guard_payment_insert();
create trigger payments_audit
after insert on public.payments
for each row execute function private.audit_payment();

create trigger receipts_audit
after insert on public.receipts
for each row execute function private.audit_receipt();

create trigger sms_notifications_prepare
before insert or update on public.sms_notifications
for each row execute function private.prepare_sms_notification();
create trigger sms_notifications_audit
after insert or update on public.sms_notifications
for each row execute function private.audit_sms_notification();

create trigger order_handover_audit
after insert on public.order_handover
for each row execute function private.audit_handover();

create view public.order_financials
with (security_invoker = true)
as
select
  o.id as order_id,
  o.order_number,
  o.customer_id,
  o.total_amount,
  coalesce(sum(p.amount), 0)::numeric(12, 2) as amount_paid,
  greatest(o.total_amount - coalesce(sum(p.amount), 0), 0)::numeric(12, 2)
    as remaining_balance,
  case
    when o.total_amount > 0 and coalesce(sum(p.amount), 0) = o.total_amount then 'paid'
    when coalesce(sum(p.amount), 0) > 0 then 'partial'
    else 'unpaid'
  end as payment_status
from public.orders o
left join public.payments p on p.order_id = o.id
group by o.id;

alter table public.staff enable row level security;
alter table public.customers enable row level security;
alter table public.daily_queue enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_photos enable row level security;
alter table public.order_tasks enable row level security;
alter table public.payments enable row level security;
alter table public.receipts enable row level security;
alter table public.order_handover enable row level security;
alter table public.order_status_history enable row level security;
alter table public.sms_notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table private.reference_counters enable row level security;

create policy staff_select_self_or_owner
  on public.staff for select to authenticated
  using (id = (select auth.uid()) or private.is_owner());
create policy staff_insert_owner
  on public.staff for insert to authenticated
  with check (private.is_owner());
create policy staff_update_owner
  on public.staff for update to authenticated
  using (private.is_owner())
  with check (private.is_owner());

create policy customers_select_staff
  on public.customers for select to authenticated
  using (private.is_active_staff());
create policy customers_insert_staff
  on public.customers for insert to authenticated
  with check (private.is_active_staff());
create policy customers_update_staff
  on public.customers for update to authenticated
  using (private.is_active_staff())
  with check (private.is_active_staff());
create policy customers_delete_owner
  on public.customers for delete to authenticated
  using (private.is_owner());

create policy daily_queue_select_staff
  on public.daily_queue for select to authenticated
  using (private.is_active_staff());
create policy daily_queue_insert_staff
  on public.daily_queue for insert to authenticated
  with check (private.is_active_staff());
create policy daily_queue_update_staff
  on public.daily_queue for update to authenticated
  using (private.is_active_staff())
  with check (private.is_active_staff());
create policy daily_queue_delete_owner
  on public.daily_queue for delete to authenticated
  using (private.is_owner());

create policy orders_select_staff
  on public.orders for select to authenticated
  using (private.is_active_staff());
create policy orders_insert_staff
  on public.orders for insert to authenticated
  with check (private.is_active_staff());
create policy orders_update_staff
  on public.orders for update to authenticated
  using (private.is_active_staff())
  with check (private.is_active_staff());

create policy order_items_select_staff
  on public.order_items for select to authenticated
  using (private.is_active_staff());
create policy order_items_insert_staff
  on public.order_items for insert to authenticated
  with check (private.is_active_staff());
create policy order_items_update_staff
  on public.order_items for update to authenticated
  using (private.is_active_staff())
  with check (private.is_active_staff());
create policy order_items_delete_staff
  on public.order_items for delete to authenticated
  using (private.is_active_staff());

create policy order_photos_select_staff
  on public.order_photos for select to authenticated
  using (private.is_active_staff());
create policy order_photos_insert_staff
  on public.order_photos for insert to authenticated
  with check (private.is_active_staff());
create policy order_photos_delete_owner
  on public.order_photos for delete to authenticated
  using (private.is_owner());

create policy order_tasks_select_staff
  on public.order_tasks for select to authenticated
  using (private.is_active_staff());
create policy order_tasks_insert_staff
  on public.order_tasks for insert to authenticated
  with check (private.is_active_staff());
create policy order_tasks_update_staff
  on public.order_tasks for update to authenticated
  using (private.is_active_staff())
  with check (private.is_active_staff());
create policy order_tasks_delete_staff
  on public.order_tasks for delete to authenticated
  using (private.is_active_staff());

create policy payments_select_staff
  on public.payments for select to authenticated
  using (private.is_active_staff());
create policy payments_insert_authorized_staff
  on public.payments for insert to authenticated
  with check (private.can_manage_payments());

create policy receipts_select_staff
  on public.receipts for select to authenticated
  using (private.is_active_staff());

create policy order_handover_select_staff
  on public.order_handover for select to authenticated
  using (private.is_active_staff());

create policy order_status_history_select_staff
  on public.order_status_history for select to authenticated
  using (private.is_active_staff());

create policy sms_notifications_select_staff
  on public.sms_notifications for select to authenticated
  using (private.is_active_staff());

create policy activity_logs_select_staff
  on public.activity_logs for select to authenticated
  using (private.is_active_staff());

revoke all on all tables in schema public from public, anon, authenticated, service_role;
revoke all on all sequences in schema public from public, anon, authenticated, service_role;
grant usage on schema public to authenticated, service_role;
grant usage on type
  public.staff_role,
  public.production_status,
  public.queue_status,
  public.payment_method,
  public.receipt_type,
  public.sms_status
to authenticated, service_role;

grant select, insert on public.staff to authenticated;
grant update (full_name, role, can_manage_payments, can_release_orders, is_active)
  on public.staff to authenticated;

grant select, delete on public.customers to authenticated;
grant select, delete on public.daily_queue to authenticated;
grant select on public.orders to authenticated;
grant select, delete on public.order_items to authenticated;
grant select, delete on public.order_photos to authenticated;
grant select, delete on public.order_tasks to authenticated;
grant select on public.payments to authenticated;
grant select on public.receipts to authenticated;
grant select on public.order_handover to authenticated;
grant select on public.order_status_history to authenticated;
grant select on public.sms_notifications to authenticated;
grant select on public.activity_logs to authenticated;
grant select on public.order_financials to authenticated;

grant insert (full_name, contact_number, address, sms_consent, sms_consent_source)
  on public.customers to authenticated;
grant update (full_name, contact_number, address, sms_consent, sms_consent_source)
  on public.customers to authenticated;

grant insert (customer_id, visit_note, status) on public.daily_queue to authenticated;
grant update (customer_id, visit_note, status) on public.daily_queue to authenticated;

grant insert (
  customer_id, order_date, requested_pickup_date, intended_use_date,
  priority, special_instructions
) on public.orders to authenticated;
grant update (
  customer_id, production_status, order_date, requested_pickup_date,
  intended_use_date, priority, special_instructions
) on public.orders to authenticated;

grant insert (
  order_id, category, description, quantity, unit_price,
  fabric_details, measurements, special_instructions
) on public.order_items to authenticated;
grant update (
  category, description, quantity, unit_price,
  fabric_details, measurements, special_instructions
) on public.order_items to authenticated;

grant insert (order_id, order_item_id, storage_path, caption)
  on public.order_photos to authenticated;
grant insert (order_id, title, sort_order) on public.order_tasks to authenticated;
grant update (title, sort_order, is_completed) on public.order_tasks to authenticated;
grant insert (order_id, amount, payment_method, reference_note)
  on public.payments to authenticated;

grant select on public.customers, public.orders, public.order_items,
  public.payments, public.order_financials to service_role;
grant select on public.sms_notifications to service_role;
grant insert (
  customer_id, order_id, notification_type, phone_number_snapshot,
  message_body, provider, status, error_message, requested_by
) on public.sms_notifications to service_role;
grant update (
  provider, provider_message_id, status, error_message, sent_at
) on public.sms_notifications to service_role;
grant select on public.activity_logs to service_role;

revoke all on all functions in schema private
  from public, anon, authenticated, service_role;
grant execute on function private.is_active_staff() to authenticated;
grant execute on function private.is_owner() to authenticated;
grant execute on function private.can_manage_payments() to authenticated;
grant execute on function private.can_release_orders() to authenticated;
grant execute on function private.can_access_order_path(text) to authenticated;
revoke all on function public.release_order(uuid, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.release_order(uuid, text, text, text, text)
  to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-photos',
  'order-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy order_photos_read_staff
  on storage.objects for select to authenticated
  using (
    bucket_id = 'order-photos'
    and private.can_access_order_path(name)
  );
create policy order_photos_upload_staff
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'order-photos'
    and private.can_access_order_path(name)
  );
create policy order_photos_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'order-photos'
    and private.is_owner()
    and private.can_access_order_path(name)
  );

commit;
