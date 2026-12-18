create or replace function public.facemex_apply_special_account_entitlements()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  account_email text;
begin
  select lower(u.email) into account_email from auth.users u where u.id = new.id;
  if account_email = 'luckymawasha72@gmail.com' then
    new.tier := 'exclusive';
    new.membership := 'exclusive';
    new.subscription_tier := 'exclusive';
    new.is_pro := true;
    new.is_active := true;
    new.subscription_plan := 'teacher_50_learners';
    new.subscription_status := 'lifetime';
    new.subscription_expires_at := null;
  end if;
  return new;
end;
$$;

revoke all on function public.facemex_apply_special_account_entitlements() from public, anon, authenticated;
drop trigger if exists facemex_special_account_entitlements on public.profiles;
create trigger facemex_special_account_entitlements before insert or update on public.profiles
for each row execute function public.facemex_apply_special_account_entitlements();

update public.profiles p set tier = p.tier
where exists (select 1 from auth.users u where u.id = p.id and lower(u.email) = 'luckymawasha72@gmail.com');

create or replace function public.facemex_has_teacher_sponsored_ai_access()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select exists (
    select 1
    from public.facemex_teacher_classroom_members m
    join public.facemex_teacher_classrooms c on c.id = m.classroom_id
    join public.profiles teacher on teacher.id = c.teacher_id
    where m.learner_user_id = auth.uid()
      and m.status = 'active'
      and teacher.is_active = true
      and teacher.subscription_plan in ('teacher_30_learners', 'teacher_50_learners')
      and (
        (teacher.subscription_status in ('active', 'trialing') and teacher.subscription_expires_at > now())
        or (teacher.subscription_status = 'lifetime' and teacher.subscription_expires_at is null)
        or (teacher.subscription_status in ('canceled', 'cancelled', 'past_due') and teacher.subscription_expires_at > now())
      )
  );
$$;

revoke all on function public.facemex_has_teacher_sponsored_ai_access() from public, anon, authenticated;
grant execute on function public.facemex_has_teacher_sponsored_ai_access() to authenticated;

notify pgrst, 'reload schema';