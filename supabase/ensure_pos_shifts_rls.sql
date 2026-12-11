-- Ensure tenant-scoped RLS for POS shifts table.
-- Run in Supabase SQL Editor when "Start Shift" fails with RLS/permission errors.

alter table public.shifts enable row level security;

drop policy if exists "pos_dev_shifts_all" on public.shifts;
drop policy if exists "shifts_tenant_all" on public.shifts;
create policy "shifts_tenant_all" on public.shifts
  for all
  to authenticated
  using (public.vyntex_user_can_access_restaurant(restaurant_id))
  with check (public.vyntex_user_can_access_restaurant(restaurant_id));
