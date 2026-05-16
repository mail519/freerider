
-- profiles
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  navn text,
  hjem_adresse text,
  hjem_lat numeric,
  hjem_lng numeric,
  virksomhedsnavn text,
  cvr text,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "own profile select" on public.profiles for select using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

-- kunder
create table public.kunder (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  navn text not null,
  adresse text,
  lat numeric,
  lng numeric,
  cvr text,
  email text,
  noter text,
  created_at timestamptz not null default now()
);
alter table public.kunder enable row level security;
create policy "own kunder all" on public.kunder for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index on public.kunder(user_id);

-- trips
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  dato date not null,
  formål text not null,
  kunde_id uuid references public.kunder on delete set null,
  fra_adresse text,
  til_adresse text,
  fra_lat numeric,
  fra_lng numeric,
  til_lat numeric,
  til_lng numeric,
  km numeric(10,1) not null,
  sats numeric(5,2) not null,
  beløb numeric(10,2) not null,
  retur boolean not null default true,
  noter text,
  raw_transcript text,
  parsed_json jsonb,
  status text not null default 'kladde',
  created_at timestamptz not null default now()
);
alter table public.trips enable row level security;
create policy "own trips all" on public.trips for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index on public.trips(user_id, dato desc);

-- indstillinger
create table public.indstillinger (
  user_id uuid primary key references public.profiles on delete cascade,
  lav_sats numeric(5,2) not null default 3.81,
  høj_sats numeric(5,2) not null default 2.23,
  tærskel_km numeric not null default 20000,
  default_email text
);
alter table public.indstillinger enable row level security;
create policy "own indst all" on public.indstillinger for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- training_data (write-only from clients)
create table public.training_data (
  id uuid primary key default gen_random_uuid(),
  user_id_hash text,
  raw_transcript text,
  parsed_json jsonb,
  user_corrections jsonb,
  created_at timestamptz not null default now()
);
alter table public.training_data enable row level security;
create policy "training insert any auth" on public.training_data for insert to authenticated with check (true);

-- auto-create profile + indstillinger on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, navn)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'navn', ''));
  insert into public.indstillinger (user_id) values (new.id);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
