create or replace function public.is_truck_court_owner()
returns boolean language sql stable security definer set search_path=public
as $fn$
  select exists(select 1 from public.user_roles where user_id=auth.uid() and role='owner');
$fn$;
revoke all on function public.is_truck_court_owner() from public;
grant execute on function public.is_truck_court_owner() to authenticated;

-- Private storage for Truck Driver citation clips.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('truck-court-evidence','truck-court-evidence',false,52428800,array['video/webm','video/mp4'])
on conflict (id) do update set public=false,file_size_limit=52428800,allowed_mime_types=array['video/webm','video/mp4'];

drop policy if exists "Truck court drivers upload own video" on storage.objects;
create policy "Truck court drivers upload own video"
on storage.objects for insert to authenticated
with check (bucket_id='truck-court-evidence' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "Truck court drivers and owners view video" on storage.objects;
create policy "Truck court drivers and owners view video"
on storage.objects for select to authenticated
using (bucket_id='truck-court-evidence' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_truck_court_owner()));
