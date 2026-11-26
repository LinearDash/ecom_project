-- One-off upgrade for a database created from an earlier schema.sql (new databases need nothing).
begin;
alter table public.orders
  add column phone text not null default '',
  add column address text not null default '',
  add column city text not null default '',
  add column notes text not null default '';
drop function public.place_order(text,jsonb,text,uuid);
create function public.place_order(p_session text,p_items jsonb,p_name text,p_request_id uuid,p_phone text,p_address text,p_city text,p_notes text) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := public.session_user_id(p_session);
  v_order uuid;
  v_email text;
  v_item record;
  v_product public.products%rowtype;
  v_total bigint := 0;
begin
  if v_user is null then raise exception 'Sign in before checking out.'; end if;
  if p_request_id is null then raise exception 'Missing checkout reference.'; end if;
  -- A retry with the same reference must not create another order or reduce stock twice.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text || p_request_id::text, 0));
  select id into v_order from public.orders where user_id=v_user and request_id=p_request_id;
  if found then return v_order; end if;
  if p_name is null or char_length(trim(p_name)) not between 2 and 100 then raise exception 'Enter your full name.'; end if;
  if p_phone is null or trim(p_phone) !~ '^\+?[0-9][0-9 -]{5,18}[0-9]$' then raise exception 'Enter a valid contact number.'; end if;
  if p_address is null or char_length(trim(p_address)) not between 5 and 200 then raise exception 'Enter your delivery address (5–200 characters).'; end if;
  if p_city is null or char_length(trim(p_city)) not between 2 and 100 then raise exception 'Enter your city.'; end if;
  if char_length(coalesce(p_notes,'')) > 300 then raise exception 'Delivery notes can be at most 300 characters.'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Your bag is invalid.'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Your bag must contain 1–100 products.'; end if;
  if exists(select 1 from jsonb_array_elements(p_items) i
    where jsonb_typeof(i) <> 'object' or i->>'id' is null or i->>'quantity' is null
    or jsonb_typeof(i->'quantity') <> 'number' or (i->>'quantity') !~ '^[0-9]+$'
    or (i->>'quantity')::numeric not between 1 and 999) then raise exception 'Invalid product quantity.'; end if;
  if (select count(*) from jsonb_array_elements(p_items)) <> (select count(distinct (i->>'id')::uuid) from jsonb_array_elements(p_items) i) then raise exception 'Duplicate products in bag.'; end if;
  select email into v_email from public.users where id=v_user;
  insert into public.orders(user_id,customer_name,email,phone,address,city,notes,request_id)
    values(v_user,trim(p_name),v_email,trim(p_phone),trim(p_address),trim(p_city),trim(coalesce(p_notes,'')),p_request_id) returning id into v_order;
  -- Lock products in stable ID order to prevent overselling and avoid deadlocks.
  for v_item in select (i->>'id')::uuid as id,(i->>'quantity')::integer as quantity from jsonb_array_elements(p_items) i order by (i->>'id')::uuid loop
    select * into v_product from public.products where id=v_item.id for update;
    if not found or not v_product.active then raise exception 'A product is no longer available. Update your bag.'; end if;
    if v_product.stock < v_item.quantity then raise exception 'Not enough stock for %. Only % available.',v_product.name,v_product.stock; end if;
    update public.products set stock=stock-v_item.quantity where id=v_product.id;
    insert into public.order_items(order_id,product_id,product_name,price,quantity)
      values(v_order,v_product.id,v_product.name,v_product.price,v_item.quantity);
    v_total := v_total + v_product.price::bigint*v_item.quantity;
  end loop;
  update public.orders set total=v_total where id=v_order;
  return v_order;
end;
$$;
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  user_id uuid not null references public.users(id),
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 1000),
  created_at timestamptz not null default now(),
  unique(product_id, user_id)
);
create index reviews_product_id_idx on public.reviews(product_id);
revoke all on public.reviews from public;
revoke all on function public.place_order(text,jsonb,text,uuid,text,text,text,text) from public;
commit;
