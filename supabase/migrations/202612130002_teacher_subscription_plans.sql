alter table public.profiles
  add column if not exists subscription_plan text,
  add column if not exists subscription_status text,
  add column if not exists subscription_expires_at timestamptz,
  add column if not exists is_active boolean not null default true;

alter table public.facemex_teacher_classrooms
  drop constraint if exists facemex_teacher_classrooms_learner_limit_check;

alter table public.facemex_teacher_classrooms
  add constraint facemex_teacher_classrooms_learner_limit_check
  check (learner_limit in (30, 50));

create or replace function public.facemex_activate_teacher_subscription(p_plan text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  target_user_id uuid := auth.uid();
begin
  if target_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_plan not in ('teacher_30_learners', 'teacher_50_learners') then
    raise exception 'Invalid Teachers Plan';
  end if;

  update public.profiles
  set
    tier = 'pro',
    subscription_plan = p_plan,
    subscription_status = 'active',
    subscription_expires_at = now() + interval '30 days',
    is_active = true
  where id = target_user_id;

  return found;
end;
$$;

revoke all on function public.facemex_activate_teacher_subscription(text) from public, anon;
grant execute on function public.facemex_activate_teacher_subscription(text) to authenticated;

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
      and p.subscription_plan in ('teacher_30_learners', 'teacher_50_learners')
      and (
        p.subscription_status in ('active', 'trialing', 'lifetime')
        or (
          p.subscription_status in ('canceled', 'cancelled', 'past_due')
          and p.subscription_expires_at is not null
          and p.subscription_expires_at > now()
        )
      )
  );
$$;
