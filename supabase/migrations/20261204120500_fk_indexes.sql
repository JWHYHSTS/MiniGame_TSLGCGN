-- Performance advisor: cover foreign keys with indexes; give private.rate_events a primary key.
create index if not exists assignment_results_student_idx on public.assignment_results(student_id);
create index if not exists assignments_created_by_idx on public.assignments(created_by);
create index if not exists audit_logs_actor_idx on public.audit_logs(actor_id);
create index if not exists class_invitations_invited_by_idx on public.class_invitations(invited_by);
create index if not exists game_sessions_assignment_idx on public.game_sessions(assignment_id);
create index if not exists profiles_reviewed_by_idx on public.profiles(reviewed_by);
create index if not exists recovery_requests_handled_by_idx on public.recovery_requests(handled_by);
create index if not exists recovery_requests_submitted_by_idx on public.recovery_requests(submitted_by);
alter table private.rate_events add column if not exists id bigint generated always as identity;
do $$ begin
  if not exists (select 1 from pg_constraint where conrelid = 'private.rate_events'::regclass and contype = 'p') then
    alter table private.rate_events add primary key (id);
  end if;
end $$;
