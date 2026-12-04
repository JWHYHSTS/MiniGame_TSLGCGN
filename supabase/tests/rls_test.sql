-- RLS / authorization test suite (TEST DATA, always rolled back).
-- Runs as normal API roles (authenticated / anon) by switching role and JWT claims;
-- never relies on service_role. Run in the SQL editor or via MCP execute_sql.
-- The final RAISE aborts the transaction so nothing is persisted.
do $$
declare
  s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); t1 uuid := gen_random_uuid(); t2 uuid := gen_random_uuid();
  ad uuid := gen_random_uuid(); x uuid := gen_random_uuid(); cls uuid; code text; aid uuid; qids text[]; r jsonb; n int; ok boolean;
  out text := ''; pass int := 0; fail int := 0;
  procedure_dummy int;
begin
  -- helper closures are emulated with inline blocks
  -- ---------- signup trigger
  -- public signUp into the student namespace (no server flag, even with role in user_metadata)
  insert into auth.users(id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'hacker@student.phaodaicokhi.invalid', '{}', '{"role":"student","account_type":"teacher"}', now(), now());
  select count(*) into n from public.profiles where id = x and role = 'none' and username is null;
  if n = 1 then pass := pass + 1; out := out || E'\nPASS public sign-up into student namespace gets NO role'; else fail := fail + 1; out := out || E'\nFAIL student namespace placeholder'; end if;
  update auth.users set raw_user_meta_data = '{"pdk_flow":"student-signup","pdk_username":"hacker"}' where id = x;
  select count(*) into n from public.profiles where id = x and role = 'none';
  if n = 1 then pass := pass + 1; out := out || E'\nPASS user_metadata flag cannot create a student'; else fail := fail + 1; out := out || E'\nFAIL user_metadata escalation'; end if;
  if public.svc_clear_student_squatter('hacker@student.phaodaicokhi.invalid') then pass := pass + 1; out := out || E'\nPASS unconfirmed squatter can be cleared by the signup function'; else fail := fail + 1; out := out || E'\nFAIL squatter not cleared'; end if;
  -- two-phase admin createUser: insert without flag, then server writes app_metadata
  insert into auth.users(id, instance_id, aud, role, email, raw_app_meta_data, created_at, updated_at)
  values (x, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'twophase@student.phaodaicokhi.invalid', '{"provider":"email"}', now(), now());
  update auth.users set email_confirmed_at = now(), raw_app_meta_data = raw_app_meta_data || '{"pdk_flow":"student-signup","pdk_username":"test_two","pdk_name":"TEST Hai pha"}' where id = x;
  select count(*) into n from public.profiles where id = x and role = 'student' and username = 'test_two';
  if n = 1 then pass := pass + 1; out := out || E'\nPASS server flag written after insert promotes to student (GoTrue two-phase)'; else fail := fail + 1; out := out || E'\nFAIL two-phase promotion'; end if;
  if not public.svc_clear_student_squatter('twophase@student.phaodaicokhi.invalid') then pass := pass + 1; out := out || E'\nPASS real student account is never cleared as squatter'; else fail := fail + 1; out := out || E'\nFAIL real account cleared'; end if;
  delete from auth.users where id = x;

  insert into auth.users(id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) values
   (s1, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','test_s1@student.phaodaicokhi.invalid', '{"pdk_flow":"student-signup","pdk_username":"test_s1","pdk_name":"TEST Học sinh 1","pdk_class":"9A"}', '{}', now(), now()),
   (s2, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','test_s2@student.phaodaicokhi.invalid', '{"pdk_flow":"student-signup","pdk_username":"test_s2","pdk_name":"TEST Học sinh 2"}', '{}', now(), now()),
   (t1, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t1@test.phaodaicokhi.invalid', '{}', '{"account_type":"teacher","display_name":"TEST GV 1","school":"TEST"}', now(), now()),
   (t2, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','t2@test.phaodaicokhi.invalid', '{}', '{"account_type":"teacher","display_name":"TEST GV 2","school":"TEST","role":"admin"}', now(), now()),
   (ad, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin@test.phaodaicokhi.invalid', '{}', '{"role":"admin"}', now(), now());
  select count(*) into n from public.profiles where id = s1 and role = 'student' and status = 'active' and username = 'test_s1';
  if n = 1 then pass := pass + 1; out := out || E'\nPASS student profile created by trigger'; else fail := fail + 1; out := out || E'\nFAIL student profile'; end if;
  select count(*) into n from public.profiles where id in (t1,t2) and role = 'teacher' and status = 'pending';
  if n = 2 then pass := pass + 1; out := out || E'\nPASS teachers start PENDING (user_metadata role ignored)'; else fail := fail + 1; out := out || E'\nFAIL teacher pending'; end if;
  select count(*) into n from public.profiles where id = ad and role = 'none';
  if n = 1 then pass := pass + 1; out := out || E'\nPASS email sign-up with metadata role=admin gets NO role'; else fail := fail + 1; out := out || E'\nFAIL admin metadata escalation'; end if;
  begin
    insert into auth.users(id, instance_id, aud, role, email, raw_app_meta_data, created_at, updated_at) values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000','authenticated','authenticated','dup@student.phaodaicokhi.invalid','{"pdk_flow":"student-signup","pdk_username":"test_s1","pdk_name":"Dup"}', now(), now());
    fail := fail + 1; out := out || E'\nFAIL duplicate username accepted';
  exception when unique_violation then pass := pass + 1; out := out || E'\nPASS duplicate username rejected (unique)'; end;
  -- promote admin exactly as the operator would (SQL editor, not API)
  update public.profiles set role = 'admin' where id = ad;

  -- ---------- as STUDENT s1
  perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.profiles;
  if n = 1 then pass := pass + 1; out := out || E'\nPASS student sees only own profile'; else fail := fail + 1; out := out || E'\nFAIL student sees '||n||' profiles'; end if;
  begin update public.profiles set role = 'admin' where id = s1; fail := fail + 1; out := out || E'\nFAIL student changed own role';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student cannot change role'; end;
  begin update public.profiles set status = 'active', username = 'x' where id = s1; fail := fail + 1; out := out || E'\nFAIL student changed status/username';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student cannot change status/username'; end;
  update public.profiles set nickname = 'Bánh Răng' where id = s1; get diagnostics n = row_count;
  if n = 1 then pass := pass + 1; out := out || E'\nPASS student can update nickname'; else fail := fail + 1; out := out || E'\nFAIL nickname update'; end if;
  begin perform public.admin_overview(); fail := fail + 1; out := out || E'\nFAIL student called admin_overview';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student blocked from admin RPC'; end;
  begin perform public.teacher_create_class('Lớp hack', null, null); fail := fail + 1; out := out || E'\nFAIL student created class';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student cannot create class'; end;
  begin insert into public.class_members(class_id, student_id, joined_via) values (gen_random_uuid(), s1, 'code'); fail := fail + 1; out := out || E'\nFAIL direct membership insert';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student cannot insert membership directly'; end;
  begin insert into public.question_attempts(user_id, session_id, question_id, skill, map, mode, solved, verified) values (s1,'PH-X','M1-Q001',1,1,'support',true,true); fail := fail + 1; out := out || E'\nFAIL direct attempt insert';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS student cannot insert attempts directly (must use sync RPC)'; end;
  begin select answer into r from public.question_bank limit 1; fail := fail + 1; out := out || E'\nFAIL answers readable';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS answer column not readable via API'; end;
  r := public.sync_attempts('[{"id":"PH-TEST-0001","mode":"support","started_at":"2020-01-01T00:00:00Z"}]',
    '[{"session_id":"PH-TEST-0001","question_id":"M3-Q001","tries":1,"wrong":0,"solved":true,"answer":{"n":8,"d":10,"r":1}},
      {"session_id":"PH-TEST-0001","question_id":"M3-Q002","tries":1,"wrong":0,"solved":true,"answer":{"n":1,"d":2,"r":1}},
      {"session_id":"PH-TEST-0001","question_id":"ZZ-Q999","tries":1,"solved":true},
      {"session_id":"PH-OTHER-9999","question_id":"M1-Q001","tries":1,"solved":true,"answer":"BC"}]');
  if (r->>'accepted')::int = 2 and (r->>'rejected')::int = 2 then pass := pass + 1; out := out || E'\nPASS sync rejects unknown question and foreign session'; else fail := fail + 1; out := out || E'\nFAIL sync '||r::text; end if;
  select count(*) filter (where verified), count(*) filter (where not verified and not solved) into n, procedure_dummy from public.question_attempts where user_id = s1;
  if n = 1 and procedure_dummy = 1 then pass := pass + 1; out := out || E'\nPASS equivalent fraction verified (8/10=4/5); wrong claimed answer NOT verified'; else fail := fail + 1; out := out || E'\nFAIL verification '||n||'/'||procedure_dummy; end if;
  r := public.sync_attempts('[]', '[{"session_id":"PH-TEST-0001","question_id":"M3-Q001","tries":1,"wrong":0,"solved":true,"answer":{"n":4,"d":5,"r":1}}]');
  select count(*) into n from public.question_attempts where user_id = s1;
  if n = 2 then pass := pass + 1; out := out || E'\nPASS resubmission is idempotent (no duplicate rows)'; else fail := fail + 1; out := out || E'\nFAIL duplicate rows '||n; end if;
  r := public.save_progress('{"maps":{}}', 0, 'TEST');
  r := public.save_progress('{"maps":{"1":{"stars":3}}}', 0, 'TEST other device');
  if r->>'status' = 'conflict' then pass := pass + 1; out := out || E'\nPASS stale cloud save detected as conflict'; else fail := fail + 1; out := out || E'\nFAIL save conflict '||r::text; end if;

  -- ---------- as PENDING teacher t1
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.teacher_create_class('9A', '2026-2027', null); fail := fail + 1; out := out || E'\nFAIL pending teacher created class';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS pending teacher cannot create class'; end;
  select count(*) into n from public.profiles where role = 'student';
  if n = 0 then pass := pass + 1; out := out || E'\nPASS pending teacher sees no student data'; else fail := fail + 1; out := out || E'\nFAIL pending teacher sees students'; end if;
  begin perform public.admin_set_teacher_status(t1, 'approve', 'self'); fail := fail + 1; out := out || E'\nFAIL teacher self-approved';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS teacher cannot self-approve'; end;

  -- ---------- as ADMIN
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
  r := public.admin_set_teacher_status(t1, 'approve', 'TEST'); r := public.admin_set_teacher_status(t2, 'approve', 'TEST');
  begin perform public.admin_set_teacher_status(t1, 'approve', 'again'); fail := fail + 1; out := out || E'\nFAIL double approval';
  exception when others then pass := pass + 1; out := out || E'\nPASS duplicate approval refused'; end;
  select count(*) into n from public.audit_logs where action = 'teacher.approve';
  if n = 2 then pass := pass + 1; out := out || E'\nPASS approvals written to audit log'; else fail := fail + 1; out := out || E'\nFAIL audit '||n; end if;
  begin delete from public.audit_logs; get diagnostics n = row_count; if n = 0 then raise insufficient_privilege; end if; fail := fail + 1; out := out || E'\nFAIL audit deletable';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS audit log cannot be deleted through API'; end;

  -- ---------- approved teacher t1 creates class, s1 joins by code
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  cls := public.teacher_create_class('TEST 9A', '2026-2027', 'TEST DATA');
  select j.code into code from public.class_join_codes j where j.class_id = cls;
  if code ~ '^[A-HJ-NP-Z2-9]{8}$' then pass := pass + 1; out := out || E'\nPASS approved teacher created class with 8-char code'; else fail := fail + 1; out := out || E'\nFAIL code'; end if;
  aid := public.teacher_create_assignment(cls, 'TEST nhiệm vụ', array[3]::smallint[], null, 2, now() - interval '1 minute', now() + interval '1 day', 0.5, null, null);
  select question_ids into qids from public.assignments where id = aid;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.join_class_with_code('WRONG123');
  if r->>'result' = 'invalid' then pass := pass + 1; out := out || E'\nPASS wrong class code refused'; else fail := fail + 1; out := out || E'\nFAIL wrong code'; end if;
  r := public.join_class_with_code(lower(code));
  if r->>'result' = 'joined' then pass := pass + 1; out := out || E'\nPASS student joined with code'; else fail := fail + 1; out := out || E'\nFAIL join '||r::text; end if;
  r := public.join_class_with_code(code);
  if r->>'result' = 'already_member' then pass := pass + 1; out := out || E'\nPASS duplicate join prevented'; else fail := fail + 1; out := out || E'\nFAIL dup join'; end if;
  select count(*) into n from public.class_join_codes;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS student cannot read join codes'; else fail := fail + 1; out := out || E'\nFAIL codes visible to student'; end if;
  -- assignment: answer both questions correctly through the real server check
  -- claim "solved" without the real answers -> must NOT complete
  r := public.sync_attempts(jsonb_build_array(jsonb_build_object('id','PH-TEST-ASG1','mode','assignment','assignment_id',aid)),
        (select jsonb_agg(jsonb_build_object('session_id','PH-TEST-ASG1','question_id',b.id,'tries',1,'wrong',0,'solved',true,'answer',null))
         from public.question_bank b where b.id = any(qids)));
  select count(*) into n from public.assignment_results where assignment_id = aid and completed_at is not null;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS assignment not completed without verified answers'; else fail := fail + 1; out := out || E'\nFAIL assignment completed without answers'; end if;
  execute 'reset role';
  -- now submit the true answers (as the client would after solving)
  r := (select jsonb_agg(jsonb_build_object('session_id','PH-TEST-ASG2','question_id',b.id,'tries',1,'wrong',0,'solved',true,'answer',b.answer)) from public.question_bank b where b.id = any(qids));
  perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  r := public.sync_attempts(jsonb_build_array(jsonb_build_object('id','PH-TEST-ASG2','mode','assignment','assignment_id',aid)), r);
  select count(*) into n from public.assignment_results where assignment_id = aid and completed_at is not null and goal_met and on_time;
  if n = 1 then pass := pass + 1; out := out || E'\nPASS assignment completed on time, goal met (server-verified)'; else fail := fail + 1; out := out || E'\nFAIL assignment result'; end if;
  select count(*) into n from public.notifications where kind in ('assignment_done');
  if n = 1 then pass := pass + 1; out := out || E'\nPASS completion notification created once'; else fail := fail + 1; out := out || E'\nFAIL notifications '||n; end if;
  r := public.class_leaderboard(cls);
  if r->>'enabled' = 'false' then pass := pass + 1; out := out || E'\nPASS leaderboard off by default'; else fail := fail + 1; out := out || E'\nFAIL leaderboard default'; end if;

  -- ---------- other student s2 and other teacher t2 see nothing of class
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', s2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.question_attempts;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS student cannot read other student attempts'; else fail := fail + 1; out := out || E'\nFAIL s2 sees attempts'; end if;
  select count(*) into n from public.profiles where id = s1;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS student cannot read other student profile'; else fail := fail + 1; out := out || E'\nFAIL s2 sees s1'; end if;
  begin perform public.class_leaderboard(cls); fail := fail + 1; out := out || E'\nFAIL non-member read leaderboard';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS non-member blocked from class leaderboard'; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', t2, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.classes where id = cls;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS teacher B cannot see class of teacher A'; else fail := fail + 1; out := out || E'\nFAIL teacher B sees class'; end if;
  begin perform public.teacher_class_stats(cls); fail := fail + 1; out := out || E'\nFAIL teacher B read stats';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS teacher B blocked from stats of class A'; end;
  select count(*) into n from public.profiles where id = s1;
  if n = 0 then pass := pass + 1; out := out || E'\nPASS teacher B cannot see student of class A'; else fail := fail + 1; out := out || E'\nFAIL teacher B sees s1'; end if;
  begin perform public.teacher_invite_student(cls, 'test_s1'); fail := fail + 1; out := out || E'\nFAIL invite into foreign class';
  exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS teacher B cannot invite into a class they do not own'; end;
  begin
    -- teacher A sees s1 data
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', t1, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.question_attempts where user_id = s1;
    if n >= 2 then pass := pass + 1; out := out || E'\nPASS teacher A reads attempts of own class student'; else fail := fail + 1; out := out || E'\nFAIL teacher A attempts '||n; end if;
    r := public.teacher_class_stats(cls);
    if (r->>'students')::int = 1 then pass := pass + 1; out := out || E'\nPASS class stats returned'; else fail := fail + 1; out := out || E'\nFAIL stats'; end if;
    perform public.teacher_update_class(cls, 'TEST 9A', '2026-2027', null, 'active', true);
    -- admin locks s1, then s1 loses access with the old token
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    r := public.admin_set_lock(s1, true, 'TEST');
    execute 'reset role';
    perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into n from public.question_attempts;
    if n = 0 then pass := pass + 1; out := out || E'\nPASS locked account cannot read own data with old token'; else fail := fail + 1; out := out || E'\nFAIL locked reads'; end if;
    begin perform public.sync_attempts('[]','[]'); fail := fail + 1; out := out || E'\nFAIL locked can sync';
    exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS locked account cannot sync'; end;
    -- anon
    execute 'reset role';
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    execute 'set local role anon';
    begin select count(*) into n from public.profiles; fail := fail + 1; out := out || E'\nFAIL anon reads profiles';
    exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS guest/anon cannot read profiles'; end;
    begin perform public.sync_attempts('[]','[]'); fail := fail + 1; out := out || E'\nFAIL anon sync';
    exception when insufficient_privilege then pass := pass + 1; out := out || E'\nPASS guest/anon cannot call learning RPCs'; end;
    if public.request_account_recovery('test_s1', 'TEST quên mật khẩu') = 'received' then pass := pass + 1; out := out || E'\nPASS anon can file recovery request'; end if;
    select count(*) into n from public.question_bank;
    if n = 228 then pass := pass + 1; out := out || E'\nPASS anon reads 228 question ids (no answers)'; else fail := fail + 1; out := out || E'\nFAIL bank count '||n; end if;
    execute 'reset role';
  exception when others then fail := fail + 1; out := out || E'\nFAIL suite error: '||sqlstate||' '||sqlerrm; execute 'reset role'; end;
  raise exception 'RESULTS pass=% fail=% %', pass, fail, out;
end $$;
