-- Fix: plpgsql variable names collided with column names (found by supabase/tests/rls_test.sql).
create or replace function private.refresh_assignment_result(p_assignment uuid, p_student uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.assignments; v_att int; v_sol int; v_ft int; v_ar int; v_hints int; v_tries int; v_first timestamptz; v_done boolean; v_was boolean; v_acc numeric;
begin
  select * into a from public.assignments where id = p_assignment;
  select count(distinct q.question_id), count(distinct q.question_id) filter (where q.solved and q.verified),
         count(distinct q.question_id) filter (where q.solved and q.verified and q.first_try),
         count(distinct q.question_id) filter (where q.solved and q.verified and not q.first_try),
         coalesce(sum(q.hints_used),0), coalesce(sum(q.tries),0), min(q.created_at)
    into v_att, v_sol, v_ft, v_ar, v_hints, v_tries, v_first
    from public.question_attempts q where q.user_id = p_student and q.assignment_id = p_assignment and q.question_id = any(a.question_ids);
  v_done := v_sol >= cardinality(a.question_ids);
  v_acc := case when v_tries > 0 then least(1, v_sol::numeric / v_tries) end;
  select r0.completed_at is not null into v_was from public.assignment_results r0 where r0.assignment_id = p_assignment and r0.student_id = p_student;
  insert into public.assignment_results as r(assignment_id, student_id, total, attempted, solved, first_try, after_retry, hints_used, started_at, completed_at, on_time, accuracy, goal_met, updated_at)
  values (p_assignment, p_student, cardinality(a.question_ids), v_att, v_sol, v_ft, v_ar, v_hints, v_first,
          case when v_done then now() end, case when v_done then (a.due_at is null or now() <= a.due_at) end, v_acc,
          case when v_done then coalesce(v_ft::numeric / cardinality(a.question_ids) >= a.goal_accuracy, false) end, now())
  on conflict (assignment_id, student_id) do update set attempted = excluded.attempted, solved = excluded.solved, first_try = excluded.first_try,
     after_retry = excluded.after_retry, hints_used = excluded.hints_used, accuracy = excluded.accuracy, updated_at = now(),
     started_at = coalesce(r.started_at, excluded.started_at),
     completed_at = coalesce(r.completed_at, excluded.completed_at), on_time = coalesce(r.on_time, excluded.on_time),
     goal_met = case when r.completed_at is null then excluded.goal_met else r.goal_met end;
  if v_done and not coalesce(v_was, false) then
    perform private.notify(p_student, 'assignment_done', 'Hoàn thành nhiệm vụ: '||a.title, null, '#assignments', 'done:'||p_assignment::text);
  end if;
end $$;
revoke execute on function private.refresh_assignment_result(uuid, uuid) from public, anon, authenticated;
