-- Admin-editable names and photos for the fixed LKM discounts, plus home banners.
-- Points and the discount value stay in the app catalog / Mytarget.

create table if not exists public.discount_presentation (
  catalog_id text primary key,
  title_pt text,
  title_en text,
  image_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.home_banners (
  id uuid primary key default gen_random_uuid(),
  title_pt text not null,
  title_en text not null,
  tag_pt text not null default '',
  tag_en text not null default '',
  image_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.discount_presentation enable row level security;
alter table public.home_banners enable row level security;

drop policy if exists discount_presentation_read on public.discount_presentation;
create policy discount_presentation_read
  on public.discount_presentation for select
  to authenticated
  using (true);

drop policy if exists discount_presentation_admin_write on public.discount_presentation;
create policy discount_presentation_admin_write
  on public.discount_presentation for all
  to authenticated
  using (
    exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  )
  with check (
    exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  );

drop policy if exists home_banners_read on public.home_banners;
create policy home_banners_read
  on public.home_banners for select
  to authenticated
  using (true);

drop policy if exists home_banners_admin_write on public.home_banners;
create policy home_banners_admin_write
  on public.home_banners for all
  to authenticated
  using (
    exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  )
  with check (
    exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  );

grant select on public.discount_presentation to authenticated;
grant insert, update, delete on public.discount_presentation to authenticated;
grant select on public.home_banners to authenticated;
grant insert, update, delete on public.home_banners to authenticated;

insert into storage.buckets (id, name, public)
values ('loyalty-media', 'loyalty-media', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists loyalty_media_public_read on storage.objects;
create policy loyalty_media_public_read
  on storage.objects for select
  to public
  using (bucket_id = 'loyalty-media');

drop policy if exists loyalty_media_admin_insert on storage.objects;
create policy loyalty_media_admin_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'loyalty-media'
    and exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  );

drop policy if exists loyalty_media_admin_update on storage.objects;
create policy loyalty_media_admin_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'loyalty-media'
    and exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  );

drop policy if exists loyalty_media_admin_delete on storage.objects;
create policy loyalty_media_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'loyalty-media'
    and exists (select 1 from public.users u where u.id = auth.uid() and u.is_admin)
  );

insert into public.home_banners (id, title_pt, title_en, tag_pt, tag_en, image_url, sort_order)
values (
  '00000000-0000-4000-8000-0000000000b1',
  'Pizza Lab',
  'Pizza Lab',
  E'5€ de desconto na pizza\x1fmoney-5',
  '€5 off pizza',
  null,
  0
)
on conflict (id) do nothing;
