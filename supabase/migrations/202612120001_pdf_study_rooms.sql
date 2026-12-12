create table if not exists public.facemex_pdf_study_rooms (
  id uuid primary key default gen_random_uuid(),
  room_name text not null unique,
  title text not null check (char_length(title) between 1 and 120),
  host_id uuid not null references auth.users(id) on delete cascade,
  document_name text,
  status text not null default 'active' check (status in ('active', 'ended')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists public.facemex_pdf_study_room_members (
  room_id uuid not null references public.facemex_pdf_study_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  role text not null default 'learner' check (role in ('host', 'learner')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (room_id, user_id)
);

create table if not exists public.facemex_pdf_study_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.facemex_pdf_study_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 120),
  content text not null check (char_length(content) between 1 and 4000),
  kind text not null default 'chat' check (kind in ('chat', 'note')),
  note_title text,
  created_at timestamptz not null default now()
);

create index if not exists facemex_pdf_study_rooms_host_idx
  on public.facemex_pdf_study_rooms(host_id, status, created_at desc);
create index if not exists facemex_pdf_study_room_messages_idx
  on public.facemex_pdf_study_room_messages(room_id, created_at desc);

alter table public.facemex_pdf_study_rooms enable row level security;
alter table public.facemex_pdf_study_room_members enable row level security;
alter table public.facemex_pdf_study_room_messages enable row level security;

revoke all on public.facemex_pdf_study_rooms from anon, authenticated;
revoke all on public.facemex_pdf_study_room_members from anon, authenticated;
revoke all on public.facemex_pdf_study_room_messages from anon, authenticated;

grant all on public.facemex_pdf_study_rooms to service_role;
grant all on public.facemex_pdf_study_room_members to service_role;
grant all on public.facemex_pdf_study_room_messages to service_role;
