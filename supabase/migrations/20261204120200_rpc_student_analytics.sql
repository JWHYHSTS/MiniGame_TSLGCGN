-- ============================================================== STUDENT
create or replace function public.join_class_with_code(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.class_join_codes; c public.classes;
begin
  if not private.is_student() then raise exception 'not authorized' using errcode = '42501'; end if;
  if not private.rate_ok('join:'||auth.uid(), 10, interval '15 minutes') then raise exception 'too many attempts' using errcode = '54000'; end if;
  select * into j from public.class_join_codes where code = upper(trim(p_code));
  if not found or not j.enabled or (j.expires_at is not null and j.expires_at < now()) then return jsonb_build_object('result','invalid'); end if;
  select * into c from public.classes where id = j.class_id;
  if c.status <> 'active' then return jsonb_build_object('result','invalid'); end if;
  insert into public.class_members(class_id, student_id, joined_via) values (c.id, auth.uid(), 'code') on conflict do nothing;
  if not found then return jsonb_build_object('result','already_member','class',c.name); end if;
  update public.class_invitations set status = 'accepted', responded_at = now() where class_id = c.id and student_id = auth.uid() and status = 'pending';
  return jsonb_build_object('result','joined','class',c.name,'class_id',c.id);
end $$;

create or replace function public.respond_invitation(p_invitation uuid, p_accept boolean)
returns text language plpgsql security definer set search_path = '' as $$
declare inv public.class_invitations;
begin
  if not private.is_student() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into inv from public.class_invitations where id = p_invitation and student_id = auth.uid() and status = 'pending' for update;
  if not found then raise exception 'invitation not found' using errcode = 'P0002'; end if;
  update public.class_invitations set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = p_invitation;
  if p_accept then insert into public.class_members(class_id, student_id, joined_via) values (inv.class_id, auth.uid(), 'invitation') on conflict do nothing; end if;
  return case when p_accept then 'accepted' else 'declined' end;
end $$;

create or replace function public.my_classes() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_student() then return '[]'::jsonb; end if;
  return jsonb_build_object(
   'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'school_year', c.school_year, 'teacher', p.display_name,
        'leaderboard_enabled', c.leaderboard_enabled, 'joined_at', m.joined_at) order by m.joined_at), '[]'::jsonb)
      from public.class_members m join public.classes c on c.id = m.class_id join public.profiles p on p.id = c.owner_id where m.student_id = auth.uid()),
   'invitations', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'class', c.name, 'teacher', p.display_name, 'created_at', i.created_at)), '[]'::jsonb)
      from public.class_invitations i join public.classes c on c.id = i.class_id join public.profiles p on p.id = i.invited_by
      where i.student_id = auth.uid() and i.status = 'pending'));
end $$;

-- recompute one student's result for one assignment (server-side, verified solves only)
create or replace function private.refresh_assignment_result(p_assignment uuid, p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.assignments; att int; sol int; ft int; ar int; hints int; tries int; first_at timestamptz; done boolean; was_done boolean; acc numeric;
begin
  select * into a from public.assignments where id = p_assignment;
  select count(distinct question_id), count(distinct question_id) filter (where solved and verified),
         count(distinct question_id) filter (where solved and verified and first_try), count(distinct question_id) filter (where solved and verified and not first_try),
         coalesce(sum(hints_used),0), coalesce(sum(tries),0), min(created_at)
    into att, sol, ft, ar, hints, tries, first_at
    from public.question_attempts where user_id = p_student and assignment_id = p_assignment and question_id = any(a.question_ids);
  done := sol >= cardinality(a.question_ids);
  acc := case when tries > 0 then least(1, sol::numeric / tries) end;
  select completed_at is not null into was_done from public.assignment_results where assignment_id = p_assignment and student_id = p_student;
  insert into public.assignment_results as r(assignment_id, student_id, total, attempted, solved, first_try, after_retry, hints_used, started_at, completed_at, on_time, accuracy, goal_met, updated_at)
  values (p_assignment, p_student, cardinality(a.question_ids), att, sol, ft, ar, hints, first_at,
          case when done then now() end, case when done then (a.due_at is null or now() <= a.due_at) end, acc,
          case when done then coalesce(ft::numeric / cardinality(a.question_ids) >= a.goal_accuracy, false) end, now())
  on conflict (assignment_id, student_id) do update set attempted = excluded.attempted, solved = excluded.solved, first_try = excluded.first_try,
     after_retry = excluded.after_retry, hints_used = excluded.hints_used, accuracy = excluded.accuracy, updated_at = now(),
     started_at = coalesce(r.started_at, excluded.started_at),
     completed_at = coalesce(r.completed_at, excluded.completed_at), on_time = coalesce(r.on_time, excluded.on_time),
     goal_met = case when r.completed_at is null then excluded.goal_met else r.goal_met end;
  if done and not coalesce(was_done, false) then
    perform private.notify(p_student, 'assignment_done', 'Hoàn thành nhiệm vụ: '||a.title, null, '#assignments', 'done:'||p_assignment::text);
  end if;
end $$;

-- Idempotent sync of learning records. Skill/map come from the server bank;
-- "verified" is true only when the submitted final answer is correct.
create or replace function public.sync_attempts(p_sessions jsonb, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare s jsonb; i jsonb; qb public.question_bank; aid uuid; okv boolean; n int := 0; rejected int := 0; touched uuid[] := '{}';
begin
  if not private.is_student() then raise exception 'not authorized' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p_items,'[]')) > 300 or jsonb_array_length(coalesce(p_sessions,'[]')) > 100 then raise exception 'batch too large' using errcode = '54000'; end if;
  if not private.rate_ok('sync:'||auth.uid(), 120, interval '10 minutes') then raise exception 'too many requests' using errcode = '54000'; end if;
  for s in select * from jsonb_array_elements(coalesce(p_sessions,'[]')) loop
    aid := null;
    if s->>'assignment_id' is not null then
      select a.id into aid from public.assignments a where a.id = (s->>'assignment_id')::uuid and private.member_of(a.class_id) and a.status = 'active' and a.starts_at <= now();
    end if;
    insert into public.game_sessions as g(id, user_id, mode, map, assignment_id, started_at, ended_at, completed)
    values (s->>'id', auth.uid(), s->>'mode', nullif(s->>'map','')::smallint, aid,
            least(coalesce((s->>'started_at')::timestamptz, now()), now()), least((s->>'ended_at')::timestamptz, now()), coalesce((s->>'completed')::boolean, false))
    on conflict (user_id, id) do update set ended_at = coalesce(excluded.ended_at, g.ended_at), completed = g.completed or excluded.completed;
  end loop;
  for i in select * from jsonb_array_elements(coalesce(p_items,'[]')) loop
    select * into qb from public.question_bank where id = i->>'question_id';
    if not found or not exists (select 1 from public.game_sessions where user_id = auth.uid() and id = i->>'session_id') then rejected := rejected + 1; continue; end if;
    select assignment_id into aid from public.game_sessions where user_id = auth.uid() and id = i->>'session_id';
    if aid is not null and not exists (select 1 from public.assignments a where a.id = aid and qb.id = any(a.question_ids)) then aid := null; end if;
    okv := coalesce((i->>'solved')::boolean, false) and private.answer_ok(qb.qtype, qb.answer, i->'answer');
    insert into public.question_attempts as q(user_id, session_id, question_id, skill, map, mode, assignment_id, tries, wrong, first_try, solved, verified,
        hints_used, max_hint, solution_viewed, seconds, created_at)
    values (auth.uid(), i->>'session_id', qb.id, qb.skill, qb.map,
        (select mode from public.game_sessions where user_id = auth.uid() and id = i->>'session_id'), aid,
        least(greatest(coalesce((i->>'tries')::int,0),0),500), least(greatest(coalesce((i->>'wrong')::int,0),0),500),
        case when okv then coalesce((i->>'wrong')::int,0) = 0 and coalesce((i->>'max_hint')::int,0) < 4 else null end,
        okv, okv,
        least(greatest(coalesce((i->>'hints_used')::int,0),0),50), least(greatest(coalesce((i->>'max_hint')::int,0),0),4),
        coalesce((i->>'solution_viewed')::boolean,false), least(greatest(coalesce((i->>'seconds')::int,0),0),86400),
        least(coalesce((i->>'at')::timestamptz, now()), now()))
    on conflict (user_id, session_id, question_id) do update set
        tries = greatest(q.tries, excluded.tries), wrong = greatest(q.wrong, excluded.wrong),
        first_try = coalesce(q.first_try, excluded.first_try), solved = q.solved or excluded.solved, verified = q.verified or excluded.verified,
        hints_used = greatest(q.hints_used, excluded.hints_used), max_hint = greatest(q.max_hint, excluded.max_hint),
        solution_viewed = q.solution_viewed or excluded.solution_viewed, seconds = greatest(q.seconds, excluded.seconds), updated_at = now();
    n := n + 1;
    if aid is not null and not aid = any(touched) then touched := touched || aid; end if;
  end loop;
  foreach aid in array touched loop perform private.refresh_assignment_result(aid, auth.uid()); end loop;
  return jsonb_build_object('accepted', n, 'rejected', rejected);
end $$;

-- cloud save with optimistic concurrency: the client must send the version it last saw
create or replace function public.save_progress(p_save jsonb, p_base_version int, p_device text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare cur public.game_progress;
begin
  if not private.is_student() then raise exception 'not authorized' using errcode = '42501'; end if;
  if jsonb_typeof(p_save) <> 'object' or pg_column_size(p_save) > 200000 then raise exception 'invalid save' using errcode = '22023'; end if;
  if not private.rate_ok('save:'||auth.uid(), 60, interval '10 minutes') then raise exception 'too many requests' using errcode = '54000'; end if;
  select * into cur from public.game_progress where user_id = auth.uid() for update;
  if not found then
    insert into public.game_progress(user_id, save, version, device_label) values (auth.uid(), p_save, 1, left(p_device,60)) returning * into cur;
    return jsonb_build_object('status','saved','version',cur.version);
  end if;
  if coalesce(p_base_version,0) <> cur.version then
    return jsonb_build_object('status','conflict','version',cur.version,'save',cur.save,'updated_at',cur.updated_at);
  end if;
  update public.game_progress set save = p_save, version = version + 1, device_label = left(p_device,60), updated_at = now() where user_id = auth.uid() returning * into cur;
  return jsonb_build_object('status','saved','version',cur.version);
end $$;

create or replace function public.record_achievements(p_ids text[])
returns int language plpgsql security definer set search_path = '' as $$
declare a text; n int := 0;
begin
  if not private.is_student() then raise exception 'not authorized' using errcode = '42501'; end if;
  if cardinality(p_ids) > 40 then raise exception 'batch too large' using errcode = '54000'; end if;
  foreach a in array p_ids loop
    if a !~ '^[a-z0-9-]{2,32}$' then continue; end if;
    insert into public.student_achievements(user_id, achievement_id) values (auth.uid(), a) on conflict do nothing;
    if found then n := n + 1; perform private.notify(auth.uid(), 'achievement', 'Mở khóa thành tích', a, '#achievements', 'ach:'||a); end if;
  end loop;
  return n;
end $$;

create or replace function public.my_assignments() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_student() then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'title', a.title, 'class', c.name, 'skills', a.skills, 'map', a.map,
      'question_ids', a.question_ids, 'objective', a.objective, 'instructions', a.instructions, 'goal_accuracy', a.goal_accuracy,
      'starts_at', a.starts_at, 'due_at', a.due_at, 'status', a.status,
      'result', (select to_jsonb(r) from public.assignment_results r where r.assignment_id = a.id and r.student_id = auth.uid()))
      order by coalesce(a.due_at, a.created_at)), '[]'::jsonb)
    from public.assignments a join public.class_members m on m.class_id = a.class_id and m.student_id = auth.uid()
    join public.classes c on c.id = a.class_id where a.status <> 'archived' and a.starts_at <= now());
end $$;

-- generates "due soon" reminders on access (no background job needed)
create or replace function public.refresh_due_reminders() returns int
language plpgsql security definer set search_path = '' as $$
declare a record; n int := 0;
begin
  if not private.is_student() then return 0; end if;
  for a in select x.id, x.title, x.due_at from public.assignments x join public.class_members m on m.class_id = x.class_id and m.student_id = auth.uid()
           where x.status = 'active' and x.due_at between now() and now() + interval '24 hours'
             and not exists (select 1 from public.assignment_results r where r.assignment_id = x.id and r.student_id = auth.uid() and r.completed_at is not null) loop
    perform private.notify(auth.uid(), 'assignment_due', 'Sắp đến hạn: '||a.title, 'Hạn '||to_char(a.due_at at time zone 'Asia/Ho_Chi_Minh','HH24:MI DD/MM'), '#assignments', 'due:'||a.id);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.mark_all_notifications_read() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null and private.not_locked()
$$;

-- ============================================================ ANALYTICS
-- Definitions (also in DATABASE_SCHEMA.md):
--  items = question rows (one per student/session/question); first_try = verified & solved without a wrong answer and without the full solution;
--  after_retry = verified & solved after ≥1 wrong; accuracy = verified solves / total answer tries.
create or replace function public.teacher_class_stats(p_class uuid, p_from timestamptz default null, p_to timestamptz default null,
  p_assignment uuid default null, p_skill smallint default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.teaches(p_class) or private.is_admin()) then raise exception 'not authorized' using errcode = '42501'; end if;
  return (with att as (
      select q.* from public.question_attempts q join public.class_members m on m.student_id = q.user_id and m.class_id = p_class
      where (p_from is null or q.created_at >= p_from) and (p_to is null or q.created_at < p_to)
        and (p_assignment is null or q.assignment_id = p_assignment) and (p_skill is null or q.skill = p_skill))
    select jsonb_build_object(
      'students', (select count(*) from public.class_members where class_id = p_class),
      'items', (select count(*) from att),
      'tries', (select coalesce(sum(tries),0) from att),
      'solved', (select count(*) from att where verified),
      'first_try', (select count(*) from att where verified and first_try),
      'after_retry', (select count(*) from att where verified and not first_try),
      'hints', (select coalesce(sum(hints_used),0) from att),
      'hint_items', (select count(*) from att where hints_used > 0),
      'skills', (select coalesce(jsonb_agg(x order by x->>'skill'), '[]'::jsonb) from (select jsonb_build_object('skill', skill, 'items', count(*), 'tries', sum(tries),
            'solved', count(*) filter (where verified), 'first_try', count(*) filter (where verified and first_try), 'hints', sum(hints_used)) x from att group by skill) s),
      'weekly', (select coalesce(jsonb_agg(x order by x->>'week'), '[]'::jsonb) from (select jsonb_build_object('week', to_char(date_trunc('week', created_at at time zone 'Asia/Ho_Chi_Minh'),'YYYY-MM-DD'),
            'items', count(*), 'first_try', count(*) filter (where verified and first_try)) x from att group by date_trunc('week', created_at at time zone 'Asia/Ho_Chi_Minh')) w),
      'hard', (select coalesce(jsonb_agg(x), '[]'::jsonb) from (select jsonb_build_object('question_id', a.question_id, 'prompt', b.prompt, 'skill', a.skill,
            'items', count(*), 'wrong', sum(a.wrong), 'students', count(distinct a.user_id)) x from att a join public.question_bank b on b.id = a.question_id
            group by a.question_id, b.prompt, a.skill having sum(a.wrong) > 0 order by sum(a.wrong)::numeric / count(*) desc, count(*) desc limit 10) h),
      'per_student', (select coalesce(jsonb_agg(x order by x->>'name'), '[]'::jsonb) from (select jsonb_build_object('student_id', p.id, 'name', p.display_name, 'username', p.username,
            'items', count(a.id), 'tries', coalesce(sum(a.tries),0), 'first_try', count(a.id) filter (where a.verified and a.first_try),
            'after_retry', count(a.id) filter (where a.verified and not a.first_try), 'hints', coalesce(sum(a.hints_used),0), 'last_at', max(a.created_at),
            'skills', (select jsonb_object_agg(skill, jsonb_build_object('items', n, 'first_try', f)) from (select skill, count(*) n, count(*) filter (where verified and first_try) f from att a2 where a2.user_id = p.id group by skill) k)) x
          from public.class_members m join public.profiles p on p.id = m.student_id left join att a on a.user_id = p.id
          where m.class_id = p_class group by p.id, p.display_name, p.username) ps),
      'assignments', (select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) from (select jsonb_build_object('id', a.id, 'title', a.title, 'due_at', a.due_at, 'status', a.status,
            'created_at', a.created_at, 'total', cardinality(a.question_ids), 'skills', a.skills, 'goal', a.goal_accuracy,
            'started', (select count(*) from public.assignment_results r where r.assignment_id = a.id and r.attempted > 0),
            'completed', (select count(*) from public.assignment_results r where r.assignment_id = a.id and r.completed_at is not null),
            'on_time', (select count(*) from public.assignment_results r where r.assignment_id = a.id and r.on_time),
            'goal_met', (select count(*) from public.assignment_results r where r.assignment_id = a.id and r.goal_met)) x
          from public.assignments a where a.class_id = p_class) asg)
    ));
end $$;

create or replace function public.teacher_assignment_results(p_assignment uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare cid uuid;
begin
  select class_id into cid from public.assignments where id = p_assignment;
  if cid is null or not (private.teaches(cid) or private.is_admin()) then raise exception 'not authorized' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('student_id', p.id, 'name', p.display_name, 'username', p.username,
      'status', case when r.completed_at is not null then 'completed' when coalesce(r.attempted,0) > 0 then 'in_progress' else 'not_started' end,
      'result', to_jsonb(r)) order by p.display_name), '[]'::jsonb)
    from public.class_members m join public.profiles p on p.id = m.student_id
    left join public.assignment_results r on r.assignment_id = p_assignment and r.student_id = p.id where m.class_id = cid);
end $$;

-- rows for CSV/XLSX export; anonymous = stable pseudonymous codes, no names
create or replace function public.teacher_export_rows(p_class uuid, p_from timestamptz default null, p_to timestamptz default null, p_anonymous boolean default false)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.teaches(p_class) or private.is_admin()) then raise exception 'not authorized' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'student', case when p_anonymous then 'HS-'||upper(substr(encode(extensions.digest(p.id::text||p_class::text,'sha256'),'hex'),1,8)) else p.username end,
      'name', case when p_anonymous then null else p.display_name end,
      'class', c.name, 'session', q.session_id, 'date', to_char(q.created_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI'),
      'mode', q.mode, 'map', q.map, 'skill', q.skill, 'question', q.question_id, 'assignment', q.assignment_id,
      'tries', q.tries, 'wrong', q.wrong, 'first_try', q.verified and coalesce(q.first_try,false), 'after_retry', q.verified and not coalesce(q.first_try,true),
      'solved', q.verified, 'hints', q.hints_used, 'max_hint', q.max_hint, 'solution', q.solution_viewed, 'seconds', q.seconds) order by q.created_at), '[]'::jsonb)
    from public.question_attempts q join public.class_members m on m.student_id = q.user_id and m.class_id = p_class
    join public.profiles p on p.id = q.user_id join public.classes c on c.id = p_class
    where (p_from is null or q.created_at >= p_from) and (p_to is null or q.created_at < p_to));
end $$;

create or replace function public.teacher_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_teacher() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'classes', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'school_year', c.school_year, 'status', c.status,
        'description', c.description, 'leaderboard_enabled', c.leaderboard_enabled, 'created_at', c.created_at,
        'code', (select to_jsonb(j) from public.class_join_codes j where j.class_id = c.id),
        'students', (select count(*) from public.class_members m where m.class_id = c.id),
        'active_assignments', (select count(*) from public.assignments a where a.class_id = c.id and a.status = 'active')) order by c.created_at), '[]'::jsonb)
      from public.classes c where c.owner_id = auth.uid()),
    'totals', (select jsonb_build_object(
        'students', count(distinct m.student_id),
        'items', (select count(*) from public.question_attempts q where q.user_id in (select m2.student_id from public.class_members m2 join public.classes c2 on c2.id = m2.class_id where c2.owner_id = auth.uid())),
        'first_try', (select count(*) from public.question_attempts q where q.verified and q.first_try and q.user_id in (select m2.student_id from public.class_members m2 join public.classes c2 on c2.id = m2.class_id where c2.owner_id = auth.uid())),
        'assignments_active', (select count(*) from public.assignments a join public.classes c3 on c3.id = a.class_id where c3.owner_id = auth.uid() and a.status = 'active'),
        'results_completed', (select count(*) from public.assignment_results r join public.assignments a on a.id = r.assignment_id join public.classes c4 on c4.id = a.class_id where c4.owner_id = auth.uid() and r.completed_at is not null),
        'results_expected', (select coalesce(sum((select count(*) from public.class_members m5 where m5.class_id = a.class_id)),0) from public.assignments a join public.classes c5 on c5.id = a.class_id where c5.owner_id = auth.uid() and a.status <> 'archived'))
      from public.class_members m join public.classes c on c.id = m.class_id where c.owner_id = auth.uid()));
end $$;

-- ============================================================ LEADERBOARD
-- Class-internal only; disabled by default; nicknames only; opt-out respected.
-- Points use server-verified data and reward persistence and corrections, not speed.
create or replace function public.class_leaderboard(p_class uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.classes;
begin
  select * into c from public.classes where id = p_class;
  if not found or not (private.member_of(p_class) or private.teaches(p_class) or private.is_admin()) then raise exception 'not authorized' using errcode = '42501'; end if;
  if not c.leaderboard_enabled then return jsonb_build_object('enabled', false); end if;
  return jsonb_build_object('enabled', true, 'rows', (select coalesce(jsonb_agg(x order by (x->>'points')::int desc, x->>'nickname'), '[]'::jsonb) from (
    select jsonb_build_object('nickname', coalesce(p.nickname, 'Kỹ sư '||left(p.id::text,4)), 'me', p.id = auth.uid(),
      'points', 3 * count(q.id) filter (where q.verified and q.first_try) + 2 * count(q.id) filter (where q.verified and not q.first_try)
              + 5 * (select count(*) from public.assignment_results r join public.assignments a on a.id = r.assignment_id where r.student_id = p.id and a.class_id = p_class and r.completed_at is not null),
      'first_try', count(q.id) filter (where q.verified and q.first_try), 'corrected', count(q.id) filter (where q.verified and not q.first_try),
      'assignments_done', (select count(*) from public.assignment_results r join public.assignments a on a.id = r.assignment_id where r.student_id = p.id and a.class_id = p_class and r.completed_at is not null)) x
    from public.class_members m join public.profiles p on p.id = m.student_id
    left join public.question_attempts q on q.user_id = p.id and q.created_at >= m.joined_at
    where m.class_id = p_class and not p.leaderboard_opt_out and p.status = 'active'
    group by p.id, p.nickname) t));
end $$;

-- =============================================================== GRANTS
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.admin_overview(), public.admin_list_users(text,text,text,int,int), public.admin_set_teacher_status(uuid,text,text),
  public.admin_set_lock(uuid,boolean,text), public.admin_list_classes(text), public.admin_transfer_class(uuid,uuid,text),
  public.admin_list_audit(int,int,text), public.admin_handle_recovery(uuid,text,text),
  public.teacher_request_recovery(uuid,text), public.teacher_create_class(text,text,text), public.teacher_update_class(uuid,text,text,text,text,boolean),
  public.teacher_set_join_code(uuid,text,timestamptz), public.teacher_invite_student(uuid,text), public.teacher_cancel_invitation(uuid),
  public.teacher_create_assignment(uuid,text,smallint[],smallint,int,timestamptz,timestamptz,numeric,text,text),
  public.teacher_update_assignment(uuid,text,timestamptz,numeric,text,text),
  public.join_class_with_code(text), public.respond_invitation(uuid,boolean), public.my_classes(), public.sync_attempts(jsonb,jsonb),
  public.save_progress(jsonb,int,text), public.record_achievements(text[]), public.my_assignments(), public.refresh_due_reminders(),
  public.mark_all_notifications_read(), public.teacher_class_stats(uuid,timestamptz,timestamptz,uuid,smallint),
  public.teacher_assignment_results(uuid), public.teacher_export_rows(uuid,timestamptz,timestamptz,boolean), public.teacher_dashboard(),
  public.class_leaderboard(uuid) to authenticated;
grant execute on function public.request_account_recovery(text,text) to anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_teacher(), private.is_student(), private.not_locked(),
  private.teaches(uuid), private.member_of(uuid), private.teaches_student(uuid) to authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
