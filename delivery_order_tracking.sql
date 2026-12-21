-- Apply in Supabase SQL Editor to enable guest order lookup and shipment tracking.
begin;

alter table public.orders
  add column if not exists shipping_status text not null default 'preparing',
  add column if not exists shipping_carrier text,
  add column if not exists tracking_number text,
  add column if not exists tracking_url text;

alter table public.orders drop constraint if exists orders_shipping_status_check;
alter table public.orders add constraint orders_shipping_status_check
  check (shipping_status in ('preparing', 'shipped', 'delivered'));

-- Guest lookup is deliberately limited to exact buyer name and phone.
drop function if exists public.lookup_guest_orders(text, text);
create function public.lookup_guest_orders(p_name text, p_phone text)
returns table (
  id bigint, order_no text, created_at timestamptz, buyer_name text,
  phone text, items_summary text, total_amount integer, memo text,
  status text, cancel_reason text, order_items jsonb, pickup_event text,
  order_type text, recipient_name text, recipient_phone text, postal_code text,
  address text, address_detail text, delivery_memo text, delivery_fee integer,
  shipping_status text, shipping_carrier text, tracking_number text, tracking_url text
)
language sql stable security definer set search_path = ''
as $$
  select o.id, o.order_no, o.created_at, o.buyer_name, o.phone,
         o.items_summary, o.total_amount, o.memo, o.status, o.cancel_reason,
         o.order_items, o.pickup_event, o.order_type, o.recipient_name,
         o.recipient_phone, o.postal_code, o.address, o.address_detail,
         o.delivery_memo, o.delivery_fee, o.shipping_status, o.shipping_carrier,
         o.tracking_number, o.tracking_url
    from public.orders o
   where length(trim(coalesce(p_name, ''))) between 2 and 80
     and length(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')) between 9 and 11
     and trim(o.buyer_name) = trim(p_name)
     and regexp_replace(coalesce(o.phone, ''), '[^0-9]', '', 'g') =
         regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g')
   order by o.created_at desc
   limit 20;
$$;
revoke all on function public.lookup_guest_orders(text, text) from public;
grant execute on function public.lookup_guest_orders(text, text) to anon, authenticated;

-- Shipment data can only be changed by a signed-in staff user.
create or replace function public.update_order_shipping(
  p_order_id bigint, p_shipping_status text, p_shipping_carrier text,
  p_tracking_number text, p_tracking_url text
)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  if p_shipping_status not in ('preparing', 'shipped', 'delivered') then
    raise exception 'Invalid shipping status' using errcode = '22023';
  end if;
  if nullif(trim(coalesce(p_tracking_url, '')), '') is not null
     and trim(p_tracking_url) !~* '^https?://' then
    raise exception 'Tracking URL must start with http:// or https://' using errcode = '22023';
  end if;
  update public.orders
     set shipping_status = p_shipping_status,
         shipping_carrier = nullif(trim(p_shipping_carrier), ''),
         tracking_number = nullif(trim(p_tracking_number), ''),
         tracking_url = nullif(trim(p_tracking_url), '')
   where id = p_order_id and order_type = 'delivery';
  if not found then
    raise exception 'Delivery order not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.update_order_shipping(bigint, text, text, text, text) from public, anon;
grant execute on function public.update_order_shipping(bigint, text, text, text, text) to authenticated;

commit;
