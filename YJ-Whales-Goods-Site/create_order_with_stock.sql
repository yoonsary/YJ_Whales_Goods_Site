-- Run this in Supabase SQL Editor after applying schema_update_delivery.sql.
-- Inventory reservation and order insertion run in the same PostgreSQL transaction.
create or replace function public.create_order_with_stock(p_order jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item jsonb;
  v_quantity integer;
  v_order_no text;
begin
  if coalesce(jsonb_typeof(p_order->'order_items'), '') <> 'array' then
    raise exception '주문 상품이 없습니다.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_order->'order_items') = 0 then
    raise exception '주문 상품이 없습니다.' using errcode = '22023';
  end if;

  -- Each conditional UPDATE locks the product row and succeeds only if stock
  -- is still on sale and sufficient. Any failure rolls back every earlier update.
  for v_item in
    select value from jsonb_array_elements(p_order->'order_items')
  loop
    v_quantity := (v_item->>'quantity')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception '잘못된 주문 수량입니다.' using errcode = '22023';
    end if;

    update public.products
       set inventory = inventory - v_quantity,
           status = case when inventory - v_quantity = 0 then 'sold_out' else status end
     where id::text = v_item->>'id'
       and status = 'on_sale'
       and inventory >= v_quantity;

    if not found then
      raise exception '품절되었거나 재고가 부족한 상품이 있습니다.' using errcode = 'P0001';
    end if;
  end loop;

  insert into public.orders (
    order_no, user_email, buyer_name, phone, depositor_name, items_summary,
    pickup_event, order_type, recipient_name, recipient_phone, postal_code,
    address, address_detail, delivery_memo, order_items, delivery_fee,
    total_amount, memo, status, is_member, discord_id, discord_username
  ) values (
    p_order->>'order_no', p_order->>'user_email', p_order->>'buyer_name',
    p_order->>'phone', p_order->>'depositor_name', p_order->>'items_summary',
    p_order->>'pickup_event', p_order->>'order_type', p_order->>'recipient_name',
    p_order->>'recipient_phone', p_order->>'postal_code', p_order->>'address',
    p_order->>'address_detail', p_order->>'delivery_memo', p_order->'order_items',
    coalesce((p_order->>'delivery_fee')::integer, 0),
    (p_order->>'total_amount')::integer, p_order->>'memo', p_order->>'status',
    coalesce((p_order->>'is_member')::boolean, false), p_order->>'discord_id',
    p_order->>'discord_username'
  ) returning order_no into v_order_no;

  return v_order_no;
end;
$$;

revoke all on function public.create_order_with_stock(jsonb) from public;
grant execute on function public.create_order_with_stock(jsonb) to anon, authenticated;
