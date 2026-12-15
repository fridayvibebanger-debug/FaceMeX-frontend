create table if not exists public.facemex_career_roadmaps (
  user_id uuid primary key references auth.users(id) on delete cascade,
  roadmap jsonb not null default '{}'::jsonb
    check (jsonb_typeof(roadmap) = 'object' and pg_column_size(roadmap) <= 65536),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists facemex_career_roadmaps_updated_idx
  on public.facemex_career_roadmaps (updated_at desc);

drop trigger if exists facemex_career_roadmaps_set_updated_at on public.facemex_career_roadmaps;
create trigger facemex_career_roadmaps_set_updated_at
before update on public.facemex_career_roadmaps
for each row execute function public.set_facemex_workspace_updated_at();

alter table public.facemex_career_roadmaps enable row level security;

grant select, insert, update, delete on public.facemex_career_roadmaps to authenticated;

drop policy if exists "Users manage their own career roadmaps" on public.facemex_career_roadmaps;
create policy "Users manage their own career roadmaps"
on public.facemex_career_roadmaps for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
