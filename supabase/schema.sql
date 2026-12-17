-- Mi panel: base de datos.
-- Pegá todo esto en Supabase > SQL Editor > New query y tocá "Run".

-- Todo lo que cargás en la app (tareas, exámenes, gastos, hábitos, etc.).
create table if not exists public.items (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists items_user_idx on public.items (user_id);

-- Los celulares donde activaste las notificaciones.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sub jsonb not null,
  created_at timestamptz not null default now()
);

-- Avisos ya enviados, para no mandar el mismo dos veces.
create table if not exists public.sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Cada persona ve y cambia solo lo suyo.
alter table public.items enable row level security;
alter table public.push_subs enable row level security;
alter table public.sent enable row level security;

drop policy if exists "items propios" on public.items;
create policy "items propios" on public.items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "subs propias" on public.push_subs;
create policy "subs propias" on public.push_subs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- "sent" solo lo usa el robot de avisos (con la clave de servicio), no la app.
