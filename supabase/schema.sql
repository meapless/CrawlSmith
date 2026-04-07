create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.schema_templates (
  id text primary key,
  name text not null,
  description text not null,
  field_guide text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_id text not null,
  input_type text not null check (input_type in ('url', 'text', 'image')),
  source_url text,
  status text not null check (status in ('running', 'completed', 'failed')),
  error_message text,
  model text,
  token_count integer,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.extracted_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  run_id uuid references public.ingestion_runs(id) on delete set null,
  template_id text not null,
  source_url text,
  raw_preview text,
  record_json jsonb not null default '{}'::jsonb,
  fingerprint text,
  confidence numeric,
  created_at timestamptz not null default now()
);

create table if not exists public.crawl_cache (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  options_hash text not null,
  markdown text,
  html text,
  links jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz,
  unique (url, options_hash)
);

create index if not exists ingestion_runs_user_created_idx
  on public.ingestion_runs (user_id, created_at desc);

create index if not exists extracted_records_user_created_idx
  on public.extracted_records (user_id, created_at desc);

create index if not exists extracted_records_user_fingerprint_idx
  on public.extracted_records (user_id, fingerprint);

create index if not exists extracted_records_json_idx
  on public.extracted_records using gin (record_json);

create index if not exists crawl_cache_url_hash_idx
  on public.crawl_cache (url, options_hash);

insert into public.schema_templates (id, name, description, field_guide)
values
  (
    'job-intel',
    'Job Intel',
    'Extract structured hiring intelligence from job posts and careers pages.',
    'Return title, company, location, remote_status, salary, seniority, skills, apply_url, deadline, summary, confidence, and is_relevant.'
  ),
  (
    'product-monitor',
    'Product Monitor',
    'Extract product, price, availability, and specification data from product pages.',
    'Return product_name, brand, price, currency, availability, specs, product_url, image_url, summary, confidence, and is_relevant.'
  )
on conflict (id) do update
set
  name = excluded.name,
  description = excluded.description,
  field_guide = excluded.field_guide;

alter table public.profiles enable row level security;
alter table public.schema_templates enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.extracted_records enable row level security;
alter table public.crawl_cache enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select
  using ((select auth.uid()) = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "Anyone can read schema templates"
  on public.schema_templates for select
  using (true);

create policy "Users can read their own ingestion runs"
  on public.ingestion_runs for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own ingestion runs"
  on public.ingestion_runs for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own ingestion runs"
  on public.ingestion_runs for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own ingestion runs"
  on public.ingestion_runs for delete
  using ((select auth.uid()) = user_id);

create policy "Users can read their own extracted records"
  on public.extracted_records for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert their own extracted records"
  on public.extracted_records for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own extracted records"
  on public.extracted_records for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own extracted records"
  on public.extracted_records for delete
  using ((select auth.uid()) = user_id);

create policy "Authenticated users can read crawl cache"
  on public.crawl_cache for select
  to authenticated
  using (true);

create policy "Authenticated users can write crawl cache"
  on public.crawl_cache for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update crawl cache"
  on public.crawl_cache for update
  to authenticated
  using (true)
  with check (true);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update
  set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
