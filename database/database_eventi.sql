-- Chi può usare le pagine (admin = può gestire le date)
create table public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  admin boolean not null default false
);
create table public.eventi_date (
  evento text not null check (evento in ('giropizza','pranzo')),
  data date not null,
  primary key (evento, data)
);
create table public.tavoli (
  id uuid primary key default gen_random_uuid(),
  evento text not null,
  data date not null,
  nome text not null,
  coperti int not null check (coperti > 0),
  nota text not null default '',
  x real,
  y real,
  creato_il timestamptz not null default now()
);
create table public.richieste (
  id uuid primary key default gen_random_uuid(),
  tavolo_id uuid not null references public.tavoli(id) on delete cascade,
  testo text not null,
  arrivato boolean not null default false,
  creata_il timestamptz not null default now()
);

create function public.ruolo_staff(solo_admin boolean default false)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (select 1 from public.staff
    where user_id = auth.uid() and (admin or not solo_admin));
$$;

alter table public.staff enable row level security;
alter table public.eventi_date enable row level security;
alter table public.tavoli enable row level security;
alter table public.richieste enable row level security;

create policy "date eventi pubbliche" on public.eventi_date for select to anon, authenticated using (true);
create policy "admin gestisce date" on public.eventi_date for all to authenticated
  using (public.ruolo_staff(true)) with check (public.ruolo_staff(true));
create policy "staff tavoli" on public.tavoli for all to authenticated
  using (public.ruolo_staff()) with check (public.ruolo_staff());
create policy "staff richieste" on public.richieste for all to authenticated
  using (public.ruolo_staff()) with check (public.ruolo_staff());

grant select, insert, update, delete on public.eventi_date, public.tavoli, public.richieste to authenticated;
grant select on public.eventi_date to anon;

alter publication supabase_realtime add table public.tavoli, public.richieste;

-- DOPO aver creato gli utenti in Authentication, esegui (con le tue email):
-- insert into public.staff select id, true  from auth.users where email = 'responsabile@esempio.it';
-- insert into public.staff select id, false from auth.users where email = 'volontari@esempio.it';
