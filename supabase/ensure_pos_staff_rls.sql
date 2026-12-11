-- Ensure tenant-scoped RLS for POS staff table.
-- Run in Supabase SQL Editor when staff create/update/delete fails with RLS.

alter table public.staff enable row level security;

drop policy if exists "pos_dev_staff_all" on public.staff;
drop policy if exists "staff_tenant_all" on public.staff;
create policy "staff_tenant_all" on public.staff
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));
