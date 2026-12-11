-- Permissive RLS for POS core tables when using the anon key in dev/demo.
-- Without policies, enabling RLS blocks all access; some projects enable RLS on public schema by default.
-- Tighten for production (auth.uid(), restaurant scoping, etc.).

alter table if exists public.sales enable row level security;
alter table if exists public.sale_items enable row level security;
alter table if exists public.restaurants enable row level security;
alter table if exists public.staff enable row level security;
alter table if exists public.shifts enable row level security;
alter table if exists public.customers enable row level security;

drop policy if exists "pos_dev_sales_all" on public.sales;
drop policy if exists "pos_dev_sales_all" on public.sales;
drop policy if exists "pos_dev_sales" on public.sales;
drop policy if exists "sales_tenant_all" on public.sales;
create policy "sales_tenant_all" on public.sales
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));

drop policy if exists "pos_dev_sale_items_all" on public.sale_items;
drop policy if exists "pos_dev_sale_items_all" on public.sale_items;
drop policy if exists "sale_items_tenant_all" on public.sale_items;
create policy "sale_items_tenant_all" on public.sale_items
  for all
  to authenticated
  using (
    exists (
      select 1 from public.sales s
      where s.id = sale_id
        and public.vyntex_user_can_access_restaurant(s.restaurant_id)
    )
  )
  with check (
    exists (
      select 1 from public.sales s
      where s.id = sale_id
        and public.vyntex_user_can_access_restaurant(s.restaurant_id)
    )
  );

drop policy if exists "pos_dev_restaurants_all" on public.restaurants;
drop policy if exists "pos_dev_restaurants_all" on public.restaurants;
-- Open restaurants policies removed; use vyntex_restaurant_for_activation RPC.

drop policy if exists "pos_dev_staff_all" on public.staff;
drop policy if exists "pos_dev_staff_all" on public.staff;
drop policy if exists "pos_dev_staff" on public.staff;
drop policy if exists "staff_tenant_all" on public.staff;
create policy "staff_tenant_all" on public.staff
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));

drop policy if exists "pos_dev_shifts_all" on public.shifts;
drop policy if exists "pos_dev_shifts_all" on public.shifts;
drop policy if exists "pos_dev_shifts" on public.shifts;
drop policy if exists "shifts_tenant_all" on public.shifts;
create policy "shifts_tenant_all" on public.shifts
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));

drop policy if exists "pos_dev_customers_all" on public.customers;
drop policy if exists "pos_dev_customers_all" on public.customers;
drop policy if exists "pos_dev_customers" on public.customers;
drop policy if exists "customers_tenant_all" on public.customers;
create policy "customers_tenant_all" on public.customers
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));

notify pgrst, 'reload schema';
