create table if not exists public.truck_court_cases (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 username text not null,
 fine_amount integer not null check(fine_amount>0),
 reason text not null,
 evidence jsonb not null default '{}'::jsonb,
 driver_statement text not null,
 status text not null default 'pending' check(status in('pending','in_session','approved','declined','paid')),
 owner_id uuid references auth.users(id) on delete set null,
 owner_username text,owner_decision_note text,session_started_at timestamptz,reviewed_at timestamptz,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.truck_court_messages (
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references public.truck_court_cases(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_username text not null,sender_role text not null check(sender_role in('driver','owner')),
 message text not null check(char_length(message) between 1 and 1000),created_at timestamptz not null default now()
);
create or replace function public.is_truck_court_owner()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.user_roles where user_id=auth.uid() and role='owner'); $$;
revoke all on function public.is_truck_court_owner() from public;
grant execute on function public.is_truck_court_owner() to authenticated;
alter table public.truck_court_cases enable row level security;
alter table public.truck_court_messages enable row level security;
drop policy if exists "Truck court read" on public.truck_court_cases;
create policy "Truck court read" on public.truck_court_cases for select to authenticated using(user_id=auth.uid() or public.is_truck_court_owner());
drop policy if exists "Truck court insert" on public.truck_court_cases;
create policy "Truck court insert" on public.truck_court_cases for insert to authenticated with check(user_id=auth.uid() and status='pending' and owner_id is null);
drop policy if exists "Truck court owner update" on public.truck_court_cases;
create policy "Truck court owner update" on public.truck_court_cases for update to authenticated using(public.is_truck_court_owner()) with check(public.is_truck_court_owner());
create or replace function public.mark_truck_court_case_paid(p_case_id uuid)
returns void language plpgsql security definer set search_path=public
as $fn$
begin
 update public.truck_court_cases
 set status='paid',updated_at=now()
 where id=p_case_id and user_id=auth.uid() and status='declined';
 if not found then raise exception 'Court case cannot be marked paid'; end if;
end
$fn$;
revoke all on function public.mark_truck_court_case_paid(uuid) from public;
grant execute on function public.mark_truck_court_case_paid(uuid) to authenticated;
drop policy if exists "Truck court messages read" on public.truck_court_messages;
create policy "Truck court messages read" on public.truck_court_messages for select to authenticated using(public.is_truck_court_owner() or exists(select 1 from public.truck_court_cases c where c.id=case_id and c.user_id=auth.uid()));
drop policy if exists "Truck court messages insert" on public.truck_court_messages;
create policy "Truck court messages insert" on public.truck_court_messages for insert to authenticated with check(sender_id=auth.uid() and ((sender_role='driver' and exists(select 1 from public.truck_court_cases c where c.id=case_id and c.user_id=auth.uid() and c.status in('pending','in_session'))) or (sender_role='owner' and public.is_truck_court_owner())));
grant select,insert,update on public.truck_court_cases to authenticated;
grant select,insert on public.truck_court_messages to authenticated;
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  alter publication supabase_realtime add table public.truck_court_cases;
  alter publication supabase_realtime add table public.truck_court_messages;
 end if;
exception when duplicate_object then null; end $$;
