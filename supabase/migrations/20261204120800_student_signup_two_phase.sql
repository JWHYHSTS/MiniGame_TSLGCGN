-- Fix found in live preview testing: GoTrue's admin createUser inserts the auth.users row
-- first and writes app_metadata in a follow-up UPDATE (same transaction), so the INSERT
-- trigger never saw pdk_flow and rejected every student sign-up.
--
-- New rule for the reserved student namespace (@student.phaodaicokhi.invalid):
--   INSERT: a placeholder profile with role 'none' (no rights at all) is created, unless the
--           row already carries the server flag. (GoTrue also sets email_confirmed_at in the
--           follow-up UPDATE, so it cannot be used as a signal at INSERT time.)
--           A public signUp into this namespace can never be confirmed (.invalid domain), so
--           it can never sign in; svc_clear_student_squatter() lets the Edge Function remove
--           such rows so nobody can reserve a username.
--   UPDATE of raw_app_meta_data: when the server-only flag pdk_flow='student-signup'
--           appears, the placeholder becomes an active STUDENT with the given username.
-- app_metadata can never be written by end users, so this cannot be used for escalation.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  is_student_ns boolean := lower(new.email) like '%@student.phaodaicokhi.invalid';
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  if is_student_ns then
    if app->>'pdk_flow' = 'student-signup' then
      insert into public.profiles(id, role, status, username, display_name, self_class, nickname)
      values (new.id, 'student', 'active', app->>'pdk_username', left(app->>'pdk_name', 80),
              nullif(left(app->>'pdk_class', 40), ''), left(app->>'pdk_username', 24));
    else
      -- placeholder without any role; becomes a student only when the server flag arrives
      insert into public.profiles(id, role, status, display_name)
      values (new.id, 'none', 'active', 'Học sinh mới');
    end if;
  elsif meta->>'account_type' = 'teacher' then
    insert into public.profiles(id, role, status, email, display_name, school)
    values (new.id, 'teacher', 'pending', lower(new.email),
            left(coalesce(nullif(trim(meta->>'display_name'), ''), split_part(new.email, '@', 1)), 80),
            left(nullif(trim(meta->>'school'), ''), 120));
  else
    insert into public.profiles(id, role, status, email, display_name)
    values (new.id, 'none', 'active', lower(new.email), left(coalesce(nullif(trim(meta->>'display_name'), ''), split_part(new.email, '@', 1)), 80));
  end if;
  return new;
end $$;

create or replace function private.handle_student_flag() returns trigger
language plpgsql security definer set search_path = '' as $$
declare app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  if lower(new.email) like '%@student.phaodaicokhi.invalid'
     and app->>'pdk_flow' = 'student-signup'
     and coalesce(old.raw_app_meta_data->>'pdk_flow', '') <> 'student-signup' then
    update public.profiles
       set role = 'student', status = 'active', username = app->>'pdk_username',
           display_name = left(app->>'pdk_name', 80), self_class = nullif(left(app->>'pdk_class', 40), ''),
           nickname = left(app->>'pdk_username', 24)
     where id = new.id and role = 'none';
  end if;
  return new;
end $$;
revoke all on function private.handle_student_flag() from public, anon, authenticated;
drop trigger if exists on_auth_user_flagged on auth.users;
create trigger on_auth_user_flagged after update of raw_app_meta_data on auth.users
  for each row execute function private.handle_student_flag();

-- service role only: remove an unconfirmed, unflagged row in the student namespace
create or replace function public.svc_clear_student_squatter(p_email text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from auth.users u
   where lower(u.email) = lower(p_email)
     and lower(u.email) like '%@student.phaodaicokhi.invalid'
     and u.email_confirmed_at is null
     and coalesce(u.raw_app_meta_data->>'pdk_flow', '') <> 'student-signup';
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.svc_clear_student_squatter(text) from public, anon, authenticated;
grant execute on function public.svc_clear_student_squatter(text) to service_role;
