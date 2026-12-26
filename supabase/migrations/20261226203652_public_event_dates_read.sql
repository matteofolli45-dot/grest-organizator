drop policy if exists "staff legge date" on public.eventi_date;
drop policy if exists "tutti leggono le date" on public.eventi_date;
drop policy if exists "date eventi pubbliche" on public.eventi_date;

create policy "date eventi pubbliche"
  on public.eventi_date
  for select
  to anon, authenticated
  using (true);

grant select on public.eventi_date to anon;
