-- =====================================================================
-- Planning de garde : schéma initial
-- À coller dans Supabase > SQL Editor > New query, puis « Run ».
-- Le script est rejouable sans risque (if not exists / or replace).
-- =====================================================================


-- ---------- Tables ----------------------------------------------------

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  first_name text not null check (char_length(first_name) between 1 and 30),
  role text not null check (role in ('parent', 'nanny')),
  color text not null,
  -- Code à usage unique pour rattacher un téléphone à ce membre.
  join_code text unique,
  created_at timestamptz not null default now()
);
create index if not exists members_user_idx on public.members(user_id);
-- Paramètres de salaire saisis par chaque membre (estimation, comparée entre membres).
alter table public.members add column if not exists pay_settings jsonb;

create table if not exists public.shifts (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  date date not null,
  start_min smallint not null check (start_min between 0 and 1439),
  end_min smallint not null check (end_min between 1 and 1439 and end_min > start_min),
  author_id uuid not null references public.members(id),
  note text,
  updated_at timestamptz not null default now(),
  unique (household_id, date)
);

create table if not exists public.absences (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null,
  from_date date not null,
  to_date date not null check (to_date >= from_date),
  declared_by uuid not null references public.members(id),
  reason text,
  updated_at timestamptz not null default now()
);

-- Types d'absence (contrainte nommée pour pouvoir l'élargir en rejouant le script).
alter table public.absences drop constraint if exists absences_kind_check;
alter table public.absences add constraint absences_kind_check
  check (kind in ('nannyLeave', 'childSick', 'childAbsence', 'familyClosure'));

create table if not exists public.notifications (
  id uuid primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  recipient_id uuid not null references public.members(id) on delete cascade,
  author_id uuid not null references public.members(id) on delete cascade,
  change jsonb not null,
  created_at timestamptz not null default now(),
  read boolean not null default false
);
create index if not exists notifications_recipient_idx on public.notifications(recipient_id, created_at desc);


-- Téléphones abonnés aux notifications push (un par membre et par téléphone).
create table if not exists public.push_subscriptions (
  endpoint text not null,
  member_id uuid not null references public.members(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  primary key (endpoint, member_id)
);

-- ---------- Fonctions d'aide (security definer : évitent la récursion RLS) ----

create or replace function public.my_member(p_household uuid)
returns public.members
language sql stable security definer set search_path = public as $$
  select * from public.members where household_id = p_household and user_id = auth.uid() limit 1;
$$;

create or replace function public.is_member(p_household uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = p_household and user_id = auth.uid());
$$;

create or replace function public.is_parent(p_household uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where household_id = p_household and user_id = auth.uid() and role = 'parent');
$$;

create or replace function public.new_join_code()
returns text
language plpgsql volatile as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sans 0/O, 1/I
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.members where join_code = code);
  end loop;
  return code;
end;
$$;

-- ---------- Sécurité : Row Level Security ------------------------------

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.shifts enable row level security;
alter table public.absences enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists households_read on public.households;
create policy households_read on public.households for select using (public.is_member(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select using (public.is_member(household_id));
-- Chacun peut changer sa propre couleur / son prénom.
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists shifts_read on public.shifts;
create policy shifts_read on public.shifts for select using (public.is_member(household_id));
drop policy if exists shifts_write on public.shifts;
create policy shifts_write on public.shifts for all
  using (public.is_parent(household_id))
  with check (public.is_parent(household_id) and author_id = (public.my_member(household_id)).id);

drop policy if exists absences_read on public.absences;
create policy absences_read on public.absences for select using (public.is_member(household_id));
drop policy if exists absences_insert on public.absences;
-- La nounou ne déclare que ses congés ; les parents, absences et fermetures.
create policy absences_insert on public.absences for insert
  with check (
    declared_by = (public.my_member(household_id)).id
    and ((public.my_member(household_id)).role = 'nanny') = (kind = 'nannyLeave')
  );
drop policy if exists absences_delete on public.absences;
-- Congés : la nounou seule ; absences de l'enfant et fermetures : n'importe quel parent du foyer.
create policy absences_delete on public.absences for delete
  using (
    declared_by = (public.my_member(household_id)).id
    or (kind <> 'nannyLeave' and public.is_parent(household_id))
  );

drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select
  using (recipient_id = (public.my_member(household_id)).id);
drop policy if exists notifications_insert on public.notifications;
create policy notifications_insert on public.notifications for insert
  with check (author_id = (public.my_member(household_id)).id);
drop policy if exists notifications_mark_read on public.notifications;
create policy notifications_mark_read on public.notifications for update
  using (recipient_id = (public.my_member(household_id)).id)
  with check (recipient_id = (public.my_member(household_id)).id);

-- Chacun ne gère que ses propres abonnements ; la fonction d'envoi lit tout avec la clé serveur.
drop policy if exists push_own on public.push_subscriptions;
create policy push_own on public.push_subscriptions for all
  using (member_id = (public.my_member(household_id)).id)
  with check (member_id = (public.my_member(household_id)).id);

-- ---------- Fonctions appelées par l'appli ----------------------------

-- Premier lancement : crée le foyer, rattache l'appelant comme parent,
-- prépare les autres membres avec un code d'invitation.
create or replace function public.create_household(
  p_parent_id uuid, p_parent_first_name text, p_parent_color text,
  p_second_parent_id uuid default null, p_second_parent_first_name text default null, p_second_parent_color text default null,
  p_nanny_id uuid default null, p_nanny_first_name text default null, p_nanny_color text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  hh uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'Ce téléphone appartient déjà à un planning';
  end if;

  insert into households default values returning id into hh;
  insert into members (id, household_id, user_id, first_name, role, color)
    values (p_parent_id, hh, auth.uid(), p_parent_first_name, 'parent', p_parent_color);
  if p_second_parent_id is not null then
    insert into members (id, household_id, first_name, role, color, join_code)
      values (p_second_parent_id, hh, p_second_parent_first_name, 'parent', p_second_parent_color, new_join_code());
  end if;
  if p_nanny_id is not null then
    insert into members (id, household_id, first_name, role, color, join_code)
      values (p_nanny_id, hh, p_nanny_first_name, 'nanny', p_nanny_color, new_join_code());
  end if;
  return hh;
end;
$$;

-- Rejoindre avec un code : rattache ce téléphone au membre et consomme le code.
create or replace function public.join_household(p_code text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  m members;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into m from members where join_code = upper(replace(trim(p_code), ' ', ''));
  if not found then raise exception 'Code inconnu ou déjà utilisé'; end if;
  -- Une nounou peut garder pour plusieurs familles, mais n'entre qu'une fois dans chacune.
  if exists (select 1 from members where user_id = auth.uid() and household_id = m.household_id) then
    raise exception 'Vous faites déjà partie de ce planning';
  end if;
  update members set user_id = auth.uid(), join_code = null where id = m.id;
  return m.household_id;
end;
$$;

-- Un parent génère un nouveau code (téléphone perdu, nouvelle installation…).
create or replace function public.regenerate_join_code(p_member_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  hh uuid;
  code text;
begin
  select household_id into hh from members where id = p_member_id;
  if hh is null or not is_parent(hh) then raise exception 'Réservé aux parents du planning'; end if;
  code := new_join_code();
  update members set join_code = code where id = p_member_id;
  return code;
end;
$$;

-- Les codes ne sont lisibles que par les parents du foyer.
create or replace function public.household_join_codes(p_household uuid)
returns table (member_id uuid, join_code text)
language sql stable security definer set search_path = public as $$
  select id, join_code from members
  where household_id = p_household and join_code is not null and is_parent(p_household);
$$;

-- Une absence supprime les horaires qu'elle couvre (la nounou n'a pas le droit
-- d'écrire dans shifts, d'où le trigger security definer).
create or replace function public.absence_clears_shifts()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from shifts
  where household_id = new.household_id and date between new.from_date and new.to_date;
  return new;
end;
$$;

drop trigger if exists absence_clears_shifts on public.absences;
create trigger absence_clears_shifts after insert on public.absences
  for each row execute function public.absence_clears_shifts();

-- ---------- Droits ------------------------------------------------------

-- Rien pour les visiteurs non connectés.
revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from public, anon;

grant execute on function
  public.create_household, public.join_household, public.regenerate_join_code,
  public.household_join_codes, public.my_member, public.is_member, public.is_parent
to authenticated;

-- Le code d'invitation ne sort jamais par un simple select, et un membre ne
-- peut modifier que son prénom et sa couleur (pas son rôle).
-- Droits explicites : le script marche que l'option « Grant API access to new
-- tables automatically » soit cochée ou non. Les règles RLS filtrent ensuite.
grant usage on schema public to authenticated;
grant select on public.households to authenticated;
grant select, insert, update, delete on public.shifts, public.absences to authenticated;
grant select, insert on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

revoke select, insert, update on public.members from authenticated;
grant select (id, household_id, user_id, first_name, role, color, pay_settings, created_at) on public.members to authenticated;
grant update (first_name, color, pay_settings) on public.members to authenticated;
revoke insert, delete on public.households from authenticated;
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- ---------- Temps réel (notifications et planning en direct) -----------

do $$
begin
  alter publication supabase_realtime add table public.shifts, public.absences, public.notifications;
exception when duplicate_object then null;
end $$;
