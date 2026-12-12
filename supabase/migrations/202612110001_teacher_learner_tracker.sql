create table if not exists public.facemex_teacher_classrooms (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null default 'My classroom' check (char_length(name) between 1 and 120),
  learner_limit integer not null check (learner_limit in (15, 30)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.facemex_teacher_classroom_members (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  learner_user_id uuid not null references auth.users(id) on delete cascade,
  learner_email text not null check (char_length(learner_email) between 3 and 320),
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  last_learning_activity_at timestamptz,
  unique (classroom_id, learner_user_id)
);

create table if not exists public.facemex_teacher_classroom_invitations (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 320),
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists facemex_teacher_invitations_pending_email_idx
  on public.facemex_teacher_classroom_invitations (classroom_id, lower(email))
  where status = 'pending';

create table if not exists public.facemex_teacher_tasks (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  teacher_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  instructions text not null check (char_length(instructions) between 1 and 20000),
  subject text not null check (char_length(subject) between 1 and 100),
  topic text not null check (char_length(topic) between 1 and 160),
  learning_objectives text[] not null default '{}',
  due_at timestamptz,
  material_paths text[] not null default '{}',
  assessment jsonb not null default '[]'::jsonb,
  grading_criteria jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.facemex_teacher_task_assignments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.facemex_teacher_tasks(id) on delete cascade,
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  learner_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'assigned'
    check (status in ('assigned', 'opened', 'in_progress', 'submitted', 'reviewed', 'returned')),
  opened_at timestamptz,
  last_activity_at timestamptz,
  submission text,
  material_submission_paths text[] not null default '{}',
  submitted_at timestamptz,
  marks_awarded numeric,
  marks_possible numeric check (marks_possible is null or marks_possible > 0),
  teacher_feedback text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, learner_user_id)
);

create table if not exists public.facemex_learner_learning_evidence (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  learner_user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 1 and 100),
  topic text not null check (char_length(topic) between 1 and 160),
  evidence_type text not null check (evidence_type in ('quiz', 'assessment', 'practice', 'teacher_observation')),
  outcome text not null check (outcome in ('correct', 'incorrect', 'needs_support', 'mastered')),
  score_percent numeric check (score_percent between 0 and 100),
  evidence_details jsonb not null default '{}'::jsonb,
  recorded_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.facemex_academic_integrity_alerts (
  id uuid primary key default gen_random_uuid(),
  classroom_id uuid not null references public.facemex_teacher_classrooms(id) on delete cascade,
  task_id uuid not null references public.facemex_teacher_tasks(id) on delete cascade,
  learner_user_id uuid not null references auth.users(id) on delete cascade,
  comparison_learner_user_id uuid references auth.users(id) on delete set null,
  pattern_type text not null check (pattern_type in ('similar_answers', 'identical_answers', 'submission_pattern')),
  evidence_summary text not null check (char_length(evidence_summary) between 1 and 4000),
  evidence_details jsonb not null default '{}'::jsonb,
  status text not null default 'flagged'
    check (status in ('flagged', 'under_review', 'reviewed', 'no_issue', 'confirmed_misconduct')),
  teacher_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists facemex_teacher_members_classroom_idx
  on public.facemex_teacher_classroom_members (classroom_id, status, joined_at desc);
create index if not exists facemex_teacher_tasks_classroom_idx
  on public.facemex_teacher_tasks (classroom_id, created_at desc);
create index if not exists facemex_teacher_assignments_learner_idx
  on public.facemex_teacher_task_assignments (learner_user_id, status);
create index if not exists facemex_learner_evidence_topic_idx
  on public.facemex_learner_learning_evidence (classroom_id, learner_user_id, subject, topic, created_at desc);
create index if not exists facemex_integrity_alerts_review_idx
  on public.facemex_academic_integrity_alerts (classroom_id, status, created_at desc);

create or replace function public.facemex_accept_teacher_invitation(
  invitation_token_hash text,
  accepted_learner_id uuid,
  accepted_learner_email text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  invitation public.facemex_teacher_classroom_invitations%rowtype;
  room public.facemex_teacher_classrooms%rowtype;
  current_member_id uuid;
  active_member_count integer;
begin
  select * into invitation
  from public.facemex_teacher_classroom_invitations
  where token_hash = invitation_token_hash
    and status = 'pending'
    and expires_at > now()
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'invitation_invalid_or_expired';
  end if;
  if lower(invitation.email) <> lower(accepted_learner_email) then
    raise exception using errcode = 'P0001', message = 'invitation_email_mismatch';
  end if;

  select * into room
  from public.facemex_teacher_classrooms
  where id = invitation.classroom_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'classroom_not_found';
  end if;

  select id into current_member_id
  from public.facemex_teacher_classroom_members
  where classroom_id = room.id and learner_user_id = accepted_learner_id and status = 'active';
  select count(*) into active_member_count
  from public.facemex_teacher_classroom_members
  where classroom_id = room.id and status = 'active';
  if current_member_id is null and active_member_count >= room.learner_limit then
    raise exception using errcode = 'P0001', message = 'classroom_full';
  end if;

  insert into public.facemex_teacher_classroom_members (
    classroom_id, learner_user_id, learner_email, status, joined_at
  ) values (
    room.id, accepted_learner_id, lower(accepted_learner_email), 'active', now()
  )
  on conflict (classroom_id, learner_user_id)
  do update set learner_email = excluded.learner_email, status = 'active', joined_at = now();

  update public.facemex_teacher_classroom_invitations
  set status = 'accepted', accepted_by = accepted_learner_id, accepted_at = now()
  where id = invitation.id;

  return room.id;
end;
$$;

create or replace function public.facemex_is_active_teacher()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_active is distinct from false
      and p.subscription_plan in ('teacher_15_learners', 'teacher_20_30_learners')
      and (
        p.subscription_status in ('active', 'trialing', 'lifetime')
        or (
          p.subscription_status in ('canceled', 'cancelled', 'past_due')
          and p.subscription_expires_at is not null
          and p.subscription_expires_at > now()
        )
      )
      and (
        p.subscription_expires_at is null
        or p.subscription_status = 'lifetime'
        or p.subscription_expires_at > now()
      )
  );
$$;

create or replace function public.facemex_teacher_owns_classroom(target_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select public.facemex_is_active_teacher()
    and exists (
      select 1 from public.facemex_teacher_classrooms c
      where c.id = target_classroom_id and c.teacher_id = auth.uid()
    );
$$;

create or replace function public.facemex_is_classroom_learner(target_classroom_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.facemex_teacher_classroom_members m
    where m.classroom_id = target_classroom_id
      and m.learner_user_id = auth.uid()
      and m.status = 'active'
  );
$$;

alter table public.facemex_teacher_classrooms enable row level security;
alter table public.facemex_teacher_classroom_members enable row level security;
alter table public.facemex_teacher_classroom_invitations enable row level security;
alter table public.facemex_teacher_tasks enable row level security;
alter table public.facemex_teacher_task_assignments enable row level security;
alter table public.facemex_learner_learning_evidence enable row level security;
alter table public.facemex_academic_integrity_alerts enable row level security;

revoke all on public.facemex_teacher_classrooms,
  public.facemex_teacher_classroom_members,
  public.facemex_teacher_classroom_invitations,
  public.facemex_teacher_tasks,
  public.facemex_teacher_task_assignments,
  public.facemex_learner_learning_evidence,
  public.facemex_academic_integrity_alerts
from anon, authenticated;

grant select on public.facemex_teacher_classrooms,
  public.facemex_teacher_classroom_members,
  public.facemex_teacher_classroom_invitations,
  public.facemex_teacher_tasks,
  public.facemex_teacher_task_assignments,
  public.facemex_learner_learning_evidence,
  public.facemex_academic_integrity_alerts
to authenticated;

grant all on public.facemex_teacher_classrooms,
  public.facemex_teacher_classroom_members,
  public.facemex_teacher_classroom_invitations,
  public.facemex_teacher_tasks,
  public.facemex_teacher_task_assignments,
  public.facemex_learner_learning_evidence,
  public.facemex_academic_integrity_alerts
to service_role;

create policy "active teachers read their classroom"
  on public.facemex_teacher_classrooms for select to authenticated
  using (teacher_id = auth.uid() and public.facemex_is_active_teacher());

create policy "class members read their own membership"
  on public.facemex_teacher_classroom_members for select to authenticated
  using (
    public.facemex_teacher_owns_classroom(classroom_id)
    or (learner_user_id = auth.uid() and status = 'active')
  );

create policy "active teachers read their invitations"
  on public.facemex_teacher_classroom_invitations for select to authenticated
  using (public.facemex_teacher_owns_classroom(classroom_id));

create policy "class teachers and assigned learners read tasks"
  on public.facemex_teacher_tasks for select to authenticated
  using (
    public.facemex_teacher_owns_classroom(classroom_id)
    or (
      public.facemex_is_classroom_learner(classroom_id)
      and exists (
        select 1 from public.facemex_teacher_task_assignments a
        where a.task_id = public.facemex_teacher_tasks.id and a.learner_user_id = auth.uid()
      )
    )
  );

create policy "class teachers and learners read their assignments"
  on public.facemex_teacher_task_assignments for select to authenticated
  using (
    public.facemex_teacher_owns_classroom(classroom_id)
    or (learner_user_id = auth.uid() and public.facemex_is_classroom_learner(classroom_id))
  );

create policy "learners and their active teacher read learning evidence"
  on public.facemex_learner_learning_evidence for select to authenticated
  using (
    public.facemex_teacher_owns_classroom(classroom_id)
    or (
      learner_user_id = auth.uid()
      and evidence_type <> 'teacher_observation'
      and public.facemex_is_classroom_learner(classroom_id)
    )
  );

create policy "only the active class teacher reads integrity alerts"
  on public.facemex_academic_integrity_alerts for select to authenticated
  using (public.facemex_teacher_owns_classroom(classroom_id));

revoke all on function public.facemex_is_active_teacher() from public, anon;
revoke all on function public.facemex_teacher_owns_classroom(uuid) from public, anon;
revoke all on function public.facemex_is_classroom_learner(uuid) from public, anon;
revoke all on function public.facemex_accept_teacher_invitation(text, uuid, text) from public, anon, authenticated;
grant execute on function public.facemex_is_active_teacher() to authenticated, service_role;
grant execute on function public.facemex_teacher_owns_classroom(uuid) to authenticated, service_role;
grant execute on function public.facemex_is_classroom_learner(uuid) to authenticated, service_role;
grant execute on function public.facemex_accept_teacher_invitation(text, uuid, text) to service_role;

notify pgrst, 'reload schema';
