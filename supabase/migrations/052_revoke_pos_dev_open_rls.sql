-- Drop legacy open pos_dev_* / contact policies and replace with tenant or admin-scoped RLS.
-- Safe to re-run. Requires vyntex_user_can_access_restaurant + vyntex_is_platform_admin (027+).

do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and (
        policyname like 'pos_dev_%'
        or policyname in (
          'pos_anon_restaurants_activation',
          'contact_submissions_all',
          'contact_replies_all'
        )
      )
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

-- Tenant-scoped policies for POS tables (authenticated owners / phone managers only)
do $$
declare
  t text;
  tables text[] := array[
    'pos_floor_tables','menu_categories','menu_items','pos_menus','pos_printers',
    'receipt_templates','pos_expenses','pos_audit_logs','pos_z_reports','pos_stock_logs',
    'pos_staff_consumption','debt_payments','sales','staff','shifts','customers'
  ];
begin
  foreach t in array tables
  loop
    if to_regclass('public.' || t) is null then
      continue;
    end if;
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_tenant_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using (public.vyntex_user_can_access_restaurant(restaurant_id)) with check (public.vyntex_user_can_access_restaurant(restaurant_id))',
      t || '_tenant_all',
      t
    );
  end loop;
end $$;

alter table if exists public.sale_items enable row level security;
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

-- Contact inbox: public insert, admin manage
alter table if exists public.contact_submissions enable row level security;
alter table if exists public.contact_replies enable row level security;

drop policy if exists "contact_submissions_insert_public" on public.contact_submissions;
create policy "contact_submissions_insert_public" on public.contact_submissions
  for insert to anon, authenticated with check (true);
drop policy if exists "contact_submissions_admin_read" on public.contact_submissions;
create policy "contact_submissions_admin_read" on public.contact_submissions
  for select to authenticated using (public.vyntex_is_platform_admin());
drop policy if exists "contact_submissions_admin_write" on public.contact_submissions;
create policy "contact_submissions_admin_write" on public.contact_submissions
  for update to authenticated
  using (public.vyntex_is_platform_admin())
  with check (public.vyntex_is_platform_admin());
drop policy if exists "contact_submissions_admin_delete" on public.contact_submissions;
create policy "contact_submissions_admin_delete" on public.contact_submissions
  for delete to authenticated using (public.vyntex_is_platform_admin());

drop policy if exists "contact_replies_admin_all" on public.contact_replies;
create policy "contact_replies_admin_all" on public.contact_replies
  for all to authenticated
  using (public.vyntex_is_platform_admin())
  with check (public.vyntex_is_platform_admin());

-- Menu photo writes: restaurant folder must be accessible
drop policy if exists "menu_photos_pos_upload" on storage.objects;
create policy "menu_photos_pos_upload"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'menu-photos'
    and public.vyntex_user_can_access_restaurant(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "menu_photos_pos_update" on storage.objects;
create policy "menu_photos_pos_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'menu-photos'
    and public.vyntex_user_can_access_restaurant(((storage.foldername(name))[1])::uuid)
  )
  with check (
    bucket_id = 'menu-photos'
    and public.vyntex_user_can_access_restaurant(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "menu_photos_pos_delete" on storage.objects;
create policy "menu_photos_pos_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'menu-photos'
    and public.vyntex_user_can_access_restaurant(((storage.foldername(name))[1])::uuid)
  );

notify pgrst, 'reload schema';
