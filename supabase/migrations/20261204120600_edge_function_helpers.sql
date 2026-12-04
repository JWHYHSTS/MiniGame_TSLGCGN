-- Helpers used by Edge Functions.
-- svc_rate_ok: callable ONLY with the service role (Edge Functions), never from the browser.
create or replace function public.svc_rate_ok(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  -- Access control is the EXECUTE grant below: only service_role may call this.
  return private.rate_ok(left(p_key, 120), greatest(1, least(p_max, 1000)), make_interval(secs => greatest(1, least(p_window_seconds, 86400))));
end $$;
revoke all on function public.svc_rate_ok(text, int, int) from public, anon, authenticated;
grant execute on function public.svc_rate_ok(text, int, int) to service_role;

-- admin_begin_password_reset: called with the ADMIN's own JWT by the admin-users Edge Function.
-- Authorisation (admin + MFA rule) stays inside the database. Returns the student's user id;
-- the Edge Function then sets a one-time temporary password with the service role.
create or replace function public.admin_begin_password_reset(p_request uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user text; v_id uuid; v_status text;
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  select username, status into v_user, v_status from public.recovery_requests where id = p_request for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  if v_status <> 'open' then raise exception 'request already handled' using errcode = '22023'; end if;
  select id into v_id from public.profiles where username = v_user and role = 'student';
  if v_id is null then raise exception 'no student with this username' using errcode = 'P0002'; end if;
  update public.recovery_requests set status = 'verified_reset', admin_note = left(p_note, 500), handled_by = auth.uid(), handled_at = now() where id = p_request;
  perform private.audit('recovery.password_reset', 'profile', v_id::text, jsonb_build_object('request', p_request), null, p_note);
  perform private.notify(v_id, 'account_status', 'Mật khẩu của bạn đã được quản trị viên đặt lại', 'Hãy đổi mật khẩu mới trong mục Hồ sơ.', '#profile', 'pwreset:'||p_request::text);
  return v_id;
end $$;
revoke all on function public.admin_begin_password_reset(uuid, text) from public, anon;
grant execute on function public.admin_begin_password_reset(uuid, text) to authenticated;

-- svc_revoke_sessions: service role only; used after an admin password reset.
create or replace function public.svc_revoke_sessions(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  delete from auth.sessions where user_id = p_user
$$;
revoke all on function public.svc_revoke_sessions(uuid) from public, anon, authenticated;
grant execute on function public.svc_revoke_sessions(uuid) to service_role;
