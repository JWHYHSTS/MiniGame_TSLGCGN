-- Pháo Đài Cơ Khí Online — server-side functions (RPC).
-- Every SECURITY DEFINER function: fixed search_path, explicit caller checks,
-- EXECUTE revoked from public and granted only to the roles that need it.

-- ------------------------------------------------------------ answer check
create or replace function private.rational_value(v jsonb) returns double precision
language sql immutable set search_path = '' as $$
  select case when v ? 'n' and v ? 'd' and v ? 'r' and (v->>'d')::double precision <> 0 and (v->>'r')::double precision >= 0
    then (v->>'n')::double precision * sqrt((v->>'r')::double precision) / (v->>'d')::double precision end
$$;
create or replace function private.answer_ok(p_type text, p_answer jsonb, p_given jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare a double precision; g double precision;
begin
  if p_given is null then return false; end if;
  if p_type in ('calculate-ratio','special-angle') then
    begin
      a := private.rational_value(p_answer); g := private.rational_value(p_given);
    exception when others then return false; end;
    return a is not null and g is not null and abs(a - g) < 1e-6;
  end if;
  return p_answer = p_given;
end $$;

-- ================================================================ ADMIN
create or replace function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'accounts', (select count(*) from public.profiles),
    'students', (select count(*) from public.profiles where role = 'student'),
    'teachers', (select count(*) from public.profiles where role = 'teacher' and status in ('active','locked')),
    'pending_teachers', (select count(*) from public.profiles where role = 'teacher' and status in ('pending','info_requested')),
    'locked', (select count(*) from public.profiles where status = 'locked'),
    'classes', (select count(*) from public.classes where status = 'active'),
    'sessions', (select count(*) from public.game_sessions),
    'attempts', (select count(*) from public.question_attempts),
    'open_recovery', (select count(*) from public.recovery_requests where status = 'open'),
    'active_7d', (select count(distinct user_id) from public.question_attempts where created_at > now() - interval '7 days'),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'attempts', n) order by d), '[]'::jsonb) from (
        select (created_at at time zone 'Asia/Ho_Chi_Minh')::date d, count(*) n from public.question_attempts
        where created_at > now() - interval '14 days' group by 1) x)
  );
end $$;

create or replace function public.admin_list_users(p_search text default null, p_role text default null, p_status text default null, p_limit int default 25, p_offset int default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(nullif(trim(p_search), ''));
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
      'total', (select count(*) from public.profiles p where (q is null or lower(p.display_name) like '%'||q||'%' or p.username like '%'||q||'%' or p.email like '%'||q||'%')
                and (p_role is null or p.role = p_role) and (p_status is null or p.status = p_status)),
      'rows', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
        select p.id, p.role, p.status, p.username, p.email, p.display_name, p.school, p.self_class, p.status_note, p.created_at, p.reviewed_at,
          (select count(*) from public.classes c where c.owner_id = p.id) as classes,
          (select count(*) from public.question_attempts a where a.user_id = p.id) as attempts
        from public.profiles p
        where (q is null or lower(p.display_name) like '%'||q||'%' or p.username like '%'||q||'%' or p.email like '%'||q||'%')
          and (p_role is null or p.role = p_role) and (p_status is null or p.status = p_status)
        order by p.created_at desc limit least(greatest(p_limit,1),100) offset greatest(p_offset,0)) x));
end $$;

-- approve / reject / request_info / revoke a teacher
create or replace function public.admin_set_teacher_status(p_user uuid, p_action text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare before public.profiles; new_status text;
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into before from public.profiles where id = p_user for update;
  if not found or before.role <> 'teacher' then raise exception 'teacher not found' using errcode = 'P0002'; end if;
  new_status := case p_action when 'approve' then 'active' when 'reject' then 'rejected' when 'request_info' then 'info_requested' when 'revoke' then 'revoked' end;
  if new_status is null then raise exception 'invalid action' using errcode = '22023'; end if;
  if before.status = 'locked' then raise exception 'account is locked; unlock first' using errcode = '22023'; end if;
  if before.status = new_status then raise exception 'already in this state' using errcode = '22023'; end if;
  if p_action = 'approve' and before.status not in ('pending','info_requested','rejected','revoked') then raise exception 'cannot approve from %', before.status using errcode = '22023'; end if;
  if p_action = 'revoke' and before.status <> 'active' then raise exception 'only active teachers can be revoked' using errcode = '22023'; end if;
  if p_action in ('reject','request_info') and before.status not in ('pending','info_requested') then raise exception 'only pending requests' using errcode = '22023'; end if;
  update public.profiles set status = new_status, status_note = left(p_reason, 500), reviewed_by = auth.uid(), reviewed_at = now() where id = p_user;
  perform private.audit('teacher.'||p_action, 'profile', p_user::text, jsonb_build_object('status', before.status), jsonb_build_object('status', new_status), p_reason);
  perform private.notify(p_user, case p_action when 'approve' then 'teacher_approved' when 'reject' then 'teacher_rejected' else 'account_status' end,
    case p_action when 'approve' then 'Tài khoản giáo viên đã được phê duyệt' when 'reject' then 'Yêu cầu giáo viên chưa được chấp thuận'
      when 'request_info' then 'Cần bổ sung thông tin tài khoản giáo viên' else 'Quyền giáo viên đã bị thu hồi' end,
    coalesce(p_reason, case p_action when 'approve' then 'Bạn đã có thể tạo lớp và giao nhiệm vụ.' else null end));
  return jsonb_build_object('id', p_user, 'status', new_status);
end $$;

create or replace function public.admin_set_lock(p_user uuid, p_lock boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare before public.profiles; after_status text;
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot lock yourself' using errcode = '22023'; end if;
  select * into before from public.profiles where id = p_user for update;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  if p_lock then
    if before.status = 'locked' then raise exception 'already locked' using errcode = '22023'; end if;
    update public.profiles set status = 'locked', locked_from_status = before.status, status_note = left(p_reason,500), reviewed_by = auth.uid(), reviewed_at = now() where id = p_user;
    after_status := 'locked';
    -- end existing sessions so refresh tokens stop working
    delete from auth.sessions where user_id = p_user;
  else
    if before.status <> 'locked' then raise exception 'not locked' using errcode = '22023'; end if;
    after_status := coalesce(before.locked_from_status, 'active');
    update public.profiles set status = after_status, locked_from_status = null, status_note = left(p_reason,500), reviewed_by = auth.uid(), reviewed_at = now() where id = p_user;
  end if;
  perform private.audit(case when p_lock then 'account.lock' else 'account.unlock' end, 'profile', p_user::text,
    jsonb_build_object('status', before.status), jsonb_build_object('status', after_status), p_reason);
  perform private.notify(p_user, 'account_status', case when p_lock then 'Tài khoản đã bị tạm khóa' else 'Tài khoản đã được mở khóa' end, p_reason);
  return jsonb_build_object('id', p_user, 'status', after_status);
end $$;

create or replace function public.admin_list_classes(p_search text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select c.id, c.name, c.school_year, c.status, c.leaderboard_enabled, c.created_at, p.display_name owner_name, p.email owner_email, c.owner_id,
      (select count(*) from public.class_members m where m.class_id = c.id) students,
      (select count(*) from public.assignments a where a.class_id = c.id) assignments
    from public.classes c join public.profiles p on p.id = c.owner_id
    where p_search is null or lower(c.name) like '%'||lower(p_search)||'%' or lower(p.display_name) like '%'||lower(p_search)||'%'
    limit 200) x);
end $$;

create or replace function public.admin_transfer_class(p_class uuid, p_new_owner uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare old uuid;
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'reason required' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_new_owner and role = 'teacher' and status = 'active') then raise exception 'new owner must be an approved teacher' using errcode = '22023'; end if;
  select owner_id into old from public.classes where id = p_class for update;
  if not found then raise exception 'class not found' using errcode = 'P0002'; end if;
  update public.classes set owner_id = p_new_owner where id = p_class;
  perform private.audit('class.transfer', 'class', p_class::text, jsonb_build_object('owner', old), jsonb_build_object('owner', p_new_owner), p_reason);
  perform private.notify(p_new_owner, 'info', 'Bạn được giao quản lý một lớp', p_reason);
end $$;

create or replace function public.admin_list_audit(p_limit int default 50, p_offset int default 0, p_action text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object('total', (select count(*) from public.audit_logs where p_action is null or action like p_action||'%'),
   'rows', (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select l.*, coalesce(p.display_name, '—') actor_name from public.audit_logs l left join public.profiles p on p.id = l.actor_id
    where p_action is null or l.action like p_action||'%' order by l.created_at desc limit least(greatest(p_limit,1),200) offset greatest(p_offset,0)) x));
end $$;

create or replace function public.admin_handle_recovery(p_id uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare before text;
begin
  if not private.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_status not in ('verified_reset','rejected','closed') then raise exception 'invalid status' using errcode = '22023'; end if;
  select status into before from public.recovery_requests where id = p_id for update;
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
  update public.recovery_requests set status = p_status, admin_note = left(p_note,500), handled_by = auth.uid(), handled_at = now() where id = p_id;
  perform private.audit('recovery.'||p_status, 'recovery_request', p_id::text, jsonb_build_object('status', before), jsonb_build_object('status', p_status), p_note);
end $$;

-- ===================================================== ACCOUNT RECOVERY
-- Public: a student who forgot the password leaves a request (no enumeration:
-- always the same answer). Rate-limited per username and globally.
create or replace function public.request_account_recovery(p_username text, p_note text)
returns text language plpgsql security definer set search_path = '' as $$
declare u text := lower(trim(p_username));
begin
  if char_length(u) < 3 or char_length(coalesce(p_note,'')) < 5 then raise exception 'invalid input' using errcode = '22023'; end if;
  if not private.rate_ok('recovery:'||u, 3, interval '1 day') or not private.rate_ok('recovery:all', 200, interval '1 hour') then
    raise exception 'too many requests' using errcode = '54000'; end if;
  insert into public.recovery_requests(username, contact_note, submitted_by) values (left(u,40), left(p_note,500), auth.uid());
  return 'received';
end $$;

-- teacher submits on behalf of a student in one of their classes
create or replace function public.teacher_request_recovery(p_student uuid, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare u text;
begin
  if not private.teaches_student(p_student) then raise exception 'not authorized' using errcode = '42501'; end if;
  select username into u from public.profiles where id = p_student;
  insert into public.recovery_requests(username, contact_note, submitted_by) values (u, left('[GV gửi] '||coalesce(p_note,''),500), auth.uid());
end $$;

-- ============================================================== TEACHER
create or replace function private.new_join_code() returns text language plpgsql volatile set search_path = '' as $$
declare alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; b bytea;
begin
  loop
    b := extensions.gen_random_bytes(8); v_code := '';
    for i in 0..7 loop v_code := v_code || substr(alphabet, (get_byte(b, i) % 32) + 1, 1); end loop;
    exit when not exists (select 1 from public.class_join_codes j where j.code = v_code);
  end loop;
  return v_code;
end $$;

create or replace function public.teacher_create_class(p_name text, p_school_year text default null, p_description text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if not private.is_teacher() then raise exception 'not authorized' using errcode = '42501'; end if;
  if (select count(*) from public.classes where owner_id = auth.uid() and status = 'active') >= 30 then raise exception 'class limit reached' using errcode = '54000'; end if;
  insert into public.classes(owner_id, name, school_year, description) values (auth.uid(), trim(p_name), nullif(trim(p_school_year),''), nullif(trim(p_description),'')) returning id into cid;
  insert into public.class_join_codes(class_id, code) values (cid, private.new_join_code());
  return cid;
end $$;

create or replace function public.teacher_update_class(p_class uuid, p_name text, p_school_year text, p_description text, p_status text, p_leaderboard boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.teaches(p_class) then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.classes set name = trim(p_name), school_year = nullif(trim(p_school_year),''), description = nullif(trim(p_description),''),
    status = p_status, leaderboard_enabled = coalesce(p_leaderboard, false) where id = p_class;
end $$;

create or replace function public.teacher_set_join_code(p_class uuid, p_action text, p_expires_at timestamptz default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.teaches(p_class) then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_action = 'regenerate' then update public.class_join_codes set code = private.new_join_code(), enabled = true, expires_at = p_expires_at, updated_at = now() where class_id = p_class;
  elsif p_action = 'disable' then update public.class_join_codes set enabled = false, updated_at = now() where class_id = p_class;
  elsif p_action = 'enable' then update public.class_join_codes set enabled = true, expires_at = p_expires_at, updated_at = now() where class_id = p_class;
  else raise exception 'invalid action' using errcode = '22023'; end if;
  return (select to_jsonb(j) from public.class_join_codes j where class_id = p_class);
end $$;

-- invite by EXACT username only (no browsing of the student directory)
create or replace function public.teacher_invite_student(p_class uuid, p_username text)
returns text language plpgsql security definer set search_path = '' as $$
declare sid uuid; cname text;
begin
  if not private.teaches(p_class) then raise exception 'not authorized' using errcode = '42501'; end if;
  if not private.rate_ok('invite:'||auth.uid(), 60, interval '1 hour') then raise exception 'too many requests' using errcode = '54000'; end if;
  select id into sid from public.profiles where username = lower(trim(p_username)) and role = 'student' and status = 'active';
  if sid is null then return 'not_found'; end if;
  if exists (select 1 from public.class_members where class_id = p_class and student_id = sid) then return 'already_member'; end if;
  if exists (select 1 from public.class_invitations where class_id = p_class and student_id = sid and status = 'pending') then return 'already_invited'; end if;
  insert into public.class_invitations(class_id, student_id, invited_by) values (p_class, sid, auth.uid());
  select name into cname from public.classes where id = p_class;
  perform private.notify(sid, 'class_invitation', 'Lời mời tham gia lớp '||cname, 'Mở “Lớp học của tôi” để xác nhận.', '#classes');
  return 'invited';
end $$;

create or replace function public.teacher_cancel_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.class_invitations i set status = 'cancelled', responded_at = now()
   where i.id = p_invitation and i.status = 'pending' and private.teaches(i.class_id);
  if not found then raise exception 'not found' using errcode = 'P0002'; end if;
end $$;

create or replace function private.pick_questions(p_skills smallint[], p_map smallint, p_count int) returns text[]
language sql volatile set search_path = '' as $$
  select array_agg(id order by ord, rnd) from (
    select id, case difficulty when 'easy' then 0 when 'normal' then 1 else 2 end ord, random() rnd
    from public.question_bank
    where skill = any(p_skills) and (case when p_map is null then map <= 5 else map = p_map end)
    order by random() limit p_count) x
$$;

create or replace function public.teacher_create_assignment(p_class uuid, p_title text, p_skills smallint[], p_map smallint, p_count int,
  p_starts_at timestamptz, p_due_at timestamptz, p_goal numeric, p_objective text, p_instructions text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare aid uuid; qs text[]; ver text; cname text; m record;
begin
  if not private.teaches(p_class) then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_count not between 1 and 30 then raise exception 'question count must be 1-30' using errcode = '22023'; end if;
  qs := private.pick_questions(p_skills, p_map, p_count);
  if qs is null or cardinality(qs) < p_count then raise exception 'not enough questions for this selection' using errcode = '22023'; end if;
  select bank_version into ver from public.question_bank limit 1;
  insert into public.assignments(class_id, created_by, title, skills, map, question_ids, bank_version, objective, instructions, goal_accuracy, starts_at, due_at)
  values (p_class, auth.uid(), trim(p_title), p_skills, p_map, qs, ver, nullif(trim(p_objective),''), nullif(trim(p_instructions),''),
          coalesce(p_goal, 0.7), coalesce(p_starts_at, now()), p_due_at) returning id into aid;
  select name into cname from public.classes where id = p_class;
  for m in select student_id from public.class_members where class_id = p_class loop
    perform private.notify(m.student_id, 'assignment_new', 'Nhiệm vụ mới: '||trim(p_title), 'Lớp '||cname||coalesce(' · hạn '||to_char(p_due_at at time zone 'Asia/Ho_Chi_Minh','HH24:MI DD/MM'),''), '#assignments', aid::text);
  end loop;
  return aid;
end $$;

create or replace function public.teacher_update_assignment(p_assignment uuid, p_title text, p_due_at timestamptz, p_goal numeric, p_instructions text, p_status text)
returns void language plpgsql security definer set search_path = '' as $$
declare cid uuid; m record;
begin
  select class_id into cid from public.assignments where id = p_assignment;
  if cid is null or not private.teaches(cid) then raise exception 'not authorized' using errcode = '42501'; end if;
  update public.assignments set title = trim(p_title), due_at = p_due_at, goal_accuracy = coalesce(p_goal, goal_accuracy), instructions = nullif(trim(p_instructions),''), status = p_status where id = p_assignment;
  for m in select student_id from public.class_members where class_id = cid loop
    perform private.notify(m.student_id, 'assignment_updated', 'Nhiệm vụ được cập nhật: '||trim(p_title), null, '#assignments');
  end loop;
end $$;

