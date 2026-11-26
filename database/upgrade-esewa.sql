-- One-off upgrade: eSewa payment tracking. New databases already get this from schema.sql.
alter table public.orders
  add column payment_method text not null default 'demo' check (payment_method in ('demo','cod','esewa')),
  add column payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid')),
  add column payment_reference text;
