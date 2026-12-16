drop function if exists public.facemex_activate_teacher_subscription(text);

create function public.facemex_activate_teacher_subscription(
  p_user_id uuid,
  p_plan text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Trusted billing service required';
  end if;
  if p_plan is null or p_plan not in ('teacher_30_learners', 'teacher_50_learners') then
    raise exception 'Invalid Teachers Plan';
  end if;
  if p_user_id is null or p_expires_at is null or p_expires_at <= now() then
    raise exception 'Valid user and subscription expiry are required';
  end if;

  update public.profiles
  set
    tier = 'pro',
    subscription_plan = p_plan,
    subscription_status = 'active',
    subscription_expires_at = p_expires_at,
    is_active = true
  where id = p_user_id;

  return found;
end;
$$;

revoke all on function public.facemex_activate_teacher_subscription(uuid, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.facemex_activate_teacher_subscription(uuid, text, timestamptz)
  to service_role;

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
      and p.is_active = true
      and p.subscription_plan in ('teacher_30_learners', 'teacher_50_learners')
      and (
        (
          p.subscription_status in ('active', 'trialing')
          and p.subscription_expires_at is not null
          and p.subscription_expires_at > now()
        )
        or (
          p.subscription_status = 'lifetime'
          and p.subscription_expires_at is null
        )
        or (
          p.subscription_status in ('canceled', 'cancelled', 'past_due')
          and p.subscription_expires_at is not null
          and p.subscription_expires_at > now()
        )
      )
  );
$$;
