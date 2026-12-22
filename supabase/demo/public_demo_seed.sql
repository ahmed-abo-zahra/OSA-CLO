-- Hosted demo only. Deliberately outside supabase/migrations: this DELETES every order,
-- so it must never reach a store with real customers.
begin;

do $$ begin
  if exists (select 1 from public.orders where customer_name not like '%(demo)' and customer_name <> 'Demo Visitor') then
    raise exception 'This database holds real orders. Demo seed refused.';
  end if;
end $$;

create table if not exists public.demo_baseline (
  product_id uuid primary key references public.products(id) on delete cascade,
  stock_quantity integer not null
);
create table if not exists public.demo_state (
  only_row boolean primary key default true check (only_row),
  last_reset timestamptz not null
);
alter table public.demo_baseline enable row level security;
alter table public.demo_state enable row level security;
revoke all on public.demo_baseline, public.demo_state from public, anon, authenticated;
insert into public.demo_baseline select id, stock_quantity from public.products on conflict do nothing;

create or replace function public.reset_public_demo()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_names text[] := array['Mona Adel','Youssef Samir','Nour Hassan','Salma Tarek','Omar Khaled','Hana Mostafa','Karim Nabil','Dina Ashraf','Laila Fathy','Mahmoud Reda','Aya Sherif','Farah Essam'];
  v_cities text[] := array['Cairo','Giza','Alexandria','Mansoura','New Damietta','Tanta'];
  v_sources text[] := array['online_store','online_store','online_store','facebook','whatsapp','instagram','walk_in'];
  v_partner record;
  v_product record;
  v_order uuid;
  v_person integer;
  v_age numeric;
  v_created timestamptz;
  v_status text;
  v_subtotal numeric(12,2);
  v_discount numeric(12,2);
  v_total numeric(12,2);
  v_paid numeric(12,2);
  v_code uuid;
  v_log jsonb;
  v_step integer;
  v_path text[];
begin
  if exists (select 1 from public.orders where customer_name not like '%(demo)' and customer_name <> 'Demo Visitor') then
    raise exception 'REAL_ORDERS_PRESENT';
  end if;
  perform pg_catalog.setseed(0.42);

  delete from public.checkout_idempotency where true;
  delete from public.orders where true;
  delete from public.reviews where true;
  delete from public.discount_codes where true;
  update public.products p
    set stock_quantity = b.stock_quantity, in_stock = b.stock_quantity > 0, is_available = true
    from public.demo_baseline b where b.product_id = p.id and p.stock_quantity <> b.stock_quantity;

  for v_partner in select id, name, pg_catalog.row_number() over (order by name) as n from public.partners order by name loop
    insert into public.discount_codes (partner_id, code, type, value, min_order, max_uses)
    values (v_partner.id, 'DEMO' || (5 + 5 * v_partner.n), 'percent', 5 + 5 * v_partner.n, 300, 500)
    returning id into v_code;

    for i in 1..36 loop
      -- More recent orders than old ones, so the charts show growth.
      v_age := pg_catalog.round((60 * pg_catalog.power((i - 0.7) / 36.0, 1.4))::numeric, 3);
      v_created := pg_catalog.now() - (v_age * interval '1 day');
      v_person := 1 + pg_catalog.floor(pg_catalog.random() * 12)::integer;
      v_status := case
        when v_age < 1 then 'pending' when v_age < 3 then 'processing' when v_age < 7 then 'shipped'
        when i % 9 = 0 then 'cancelled' else 'closed' end;

      insert into public.orders (partner_id, customer_name, customer_phone, customer_address, source, status, created_at, updated_at)
      values (v_partner.id, v_names[v_person] || ' (demo)', '010000000' || pg_catalog.lpad(v_person::text, 2, '0'),
        'Sample address, ' || v_cities[1 + v_person % 6], v_sources[1 + pg_catalog.floor(pg_catalog.random() * 7)::integer],
        v_status, v_created, v_created)
      returning id into v_order;

      for v_product in
        select * from public.products where partner_id = v_partner.id
        order by pg_catalog.random() limit 1 + pg_catalog.floor(pg_catalog.random() * 3)::integer
      loop
        insert into public.order_items (order_id, product_id, product_name_en, product_name_ar, image_url, quantity, size, color, unit_price, cost_price, created_at)
        values (v_order, v_product.id, v_product.name_en, v_product.name_ar, v_product.image_url,
          1 + pg_catalog.floor(pg_catalog.random() * 2)::integer, v_product.sizes[1], v_product.colors[1],
          v_product.selling_price, v_product.cost_price, v_created);
      end loop;

      select pg_catalog.sum(quantity * unit_price) into v_subtotal from public.order_items where order_id = v_order;
      v_discount := case when i % 5 = 0 and v_subtotal >= 300
        then pg_catalog.round(v_subtotal * (5 + 5 * v_partner.n) / 100, 2) else 0 end;
      v_total := v_subtotal - v_discount;
      v_paid := case when v_status in ('closed', 'shipped') then v_total
        when v_status = 'processing' then pg_catalog.round(v_total * 0.5, 2) else 0 end;

      v_path := case v_status when 'pending' then array['pending'] when 'processing' then array['pending','processing']
        when 'shipped' then array['pending','processing','shipped'] when 'cancelled' then array['pending','cancelled']
        else array['pending','processing','shipped','closed'] end;
      v_log := '[]'::jsonb;
      for v_step in 1..pg_catalog.cardinality(v_path) loop
        v_log := v_log || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object(
          'status', v_path[v_step], 'by', case when v_step = 1 then 'Storefront' else v_partner.name end,
          'at', least(pg_catalog.now(), v_created + (v_step - 1) * interval '20 hours')));
      end loop;

      update public.orders set total_amount = v_total, discount_amount = v_discount, paid_amount = v_paid,
        requested_payment_type = case when v_status = 'processing' then 'deposit' else 'full' end,
        requested_deposit_amount = case when v_status = 'processing' then v_paid else v_total end,
        discount_code_id = case when v_discount > 0 then v_code end, activity_log = v_log
      where id = v_order;
    end loop;

    update public.discount_codes set uses_count = (select pg_catalog.count(*) from public.orders where discount_code_id = v_code) where id = v_code;
  end loop;

  insert into public.demo_state values (true, pg_catalog.now())
  on conflict (only_row) do update set last_reset = excluded.last_reset;
end;
$$;

create or replace function public.reset_public_demo_if_due()
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.demo_state where last_reset < pg_catalog.now() - interval '20 hours' for update;
  if not found then return false; end if;
  perform public.reset_public_demo();
  return true;
end;
$$;

revoke all on function public.reset_public_demo(), public.reset_public_demo_if_due() from public, anon, authenticated;
grant execute on function public.reset_public_demo_if_due() to service_role;

select public.reset_public_demo();
commit;
