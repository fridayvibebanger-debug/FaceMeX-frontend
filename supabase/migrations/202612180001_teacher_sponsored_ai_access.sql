create or replace function public.facemex_has_active_teacher_learner_access()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.facemex_teacher_classroom_members m
    join public.facemex_teacher_classrooms c on c.id = m.classroom_id
    join public.profiles teacher_profile on teacher_profile.id = c.teacher_id
    where m.learner_user_id = auth.uid()
      and m.status = 'active'
      and teacher_profile.is_active is distinct from false
      and teacher_profile.subscription_plan in ('teacher_30_learners', 'teacher_50_learners')
      and (
        teacher_profile.subscription_status in ('active', 'trialing', 'lifetime')
        or (
          teacher_profile.subscription_status in ('canceled', 'cancelled', 'past_due')
          and teacher_profile.subscription_expires_at is not null
          and teacher_profile.subscription_expires_at > now()
        )
      )
      and (
        teacher_profile.subscription_expires_at is null
        or teacher_profile.subscription_expires_at > now()
      )
  );
$$;

revoke all on function public.facemex_has_active_teacher_learner_access() from public, anon;
grant execute on function public.facemex_has_active_teacher_learner_access() to authenticated, service_role;

do $$
declare
  updated_profiles integer;
begin
  update public.profiles as learner_profile
  set
    tier = 'exclusive',
    is_pro = true,
    is_active = true,
    subscription_plan = 'teacher_50_learners',
    subscription_status = 'lifetime',
    subscription_expires_at = null
  from auth.users as auth_user
  where learner_profile.id = auth_user.id
    and lower(auth_user.email) = 'luckymawasha72@gmail.com';

  get diagnostics updated_profiles = row_count;
  if updated_profiles <> 1 then
    raise exception 'Expected one FaceMeX profile for luckymawasha72@gmail.com; updated % profiles.', updated_profiles;
  end if;
end;
$$;

notify pgrst, 'reload schema';
