-- Pháo Đài Cơ Khí Online — core schema, helpers and RLS.
-- All timestamps are timestamptz (UTC). No passwords or secrets are stored here:
-- passwords live only in Supabase Auth.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('student','teacher','admin','none')),
  status text not null check (status in ('active','pending','info_requested','rejected','revoked','locked')),
  locked_from_status text check (locked_from_status in ('active','pending','info_requested','rejected','revoked')),
  username text unique check (username ~ '^[a-z0-9][a-z0-9._]{2,23}$'),
  email text,
  display_name text not null check (char_length(display_name) between 2 and 80),
  nickname text check (char_length(nickname) between 2 and 24),
  school text check (char_length(school) <= 120),
  self_class text check (char_length(self_class) <= 40),
  leaderboard_opt_out boolean not null default false,
  status_note text check (char_length(status_note) <= 500),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_has_username check (role <> 'student' or username is not null)
);
create index profiles_role_status_idx on public.profiles(role, status);

-- ------------------------------------------------------------ question bank
-- Mirror of data/questions.json (ids, skill, map, answer) so the server can
-- validate question ids and verify submitted answers. Answers are not readable
-- through the API (column privileges below).
create table public.question_bank (
  id text primary key check (id ~ '^(M[1-5]|B[1-5])-Q[0-9]{3}$'),
  map smallint not null check (map between 1 and 6),
  skill smallint not null check (skill between 1 and 5),
  qtype text not null,
  difficulty text not null check (difficulty in ('easy','normal','challenge')),
  prompt text not null,
  answer jsonb not null,
  bank_version text not null
);
create index question_bank_skill_idx on public.question_bank(skill, difficulty);

-- ----------------------------------------------------------------- classes
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id),
  name text not null check (char_length(name) between 2 and 60),
  school_year text check (school_year ~ '^[0-9]{4}-[0-9]{4}$'),
  description text check (char_length(description) <= 500),
  status text not null default 'active' check (status in ('active','archived')),
  leaderboard_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index classes_owner_idx on public.classes(owner_id);

create table public.class_join_codes (
  class_id uuid primary key references public.classes(id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  enabled boolean not null default true,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_via text not null check (joined_via in ('code','invitation')),
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_members_student_idx on public.class_members(student_id);

create table public.class_invitations (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  invited_by uuid not null references public.profiles(id),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create unique index class_invitations_one_pending on public.class_invitations(class_id, student_id) where status = 'pending';
create index class_invitations_student_idx on public.class_invitations(student_id, status);

-- ------------------------------------------------------------- game data
create table public.game_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  save jsonb not null check (jsonb_typeof(save) = 'object' and pg_column_size(save) < 200000),
  version integer not null default 1 check (version > 0),
  device_label text check (char_length(device_label) <= 60),
  updated_at timestamptz not null default now()
);

create table public.game_sessions (
  id text not null check (id ~ '^PH-[A-Z0-9-]{4,40}$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  mode text not null check (mode in ('journey','support','quick','review','assignment')),
  map smallint check (map between 1 and 6),
  assignment_id uuid,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  completed boolean not null default false,
  primary key (user_id, id)
);

create table public.question_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id text not null,
  question_id text not null references public.question_bank(id),
  skill smallint not null check (skill between 1 and 5),
  map smallint not null check (map between 1 and 6),
  mode text not null check (mode in ('journey','support','quick','review','assignment')),
  assignment_id uuid,
  tries smallint not null default 0 check (tries between 0 and 500),
  wrong smallint not null default 0 check (wrong between 0 and 500),
  first_try boolean,
  solved boolean not null default false,
  verified boolean not null default false,
  hints_used smallint not null default 0 check (hints_used between 0 and 50),
  max_hint smallint not null default 0 check (max_hint between 0 and 4),
  solution_viewed boolean not null default false,
  seconds integer not null default 0 check (seconds between 0 and 86400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, session_id, question_id),
  foreign key (user_id, session_id) references public.game_sessions(user_id, id) on delete cascade
);
create index question_attempts_user_time_idx on public.question_attempts(user_id, created_at);
create index question_attempts_assignment_idx on public.question_attempts(assignment_id) where assignment_id is not null;
create index question_attempts_question_idx on public.question_attempts(question_id);

create table public.student_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null check (achievement_id ~ '^[a-z0-9-]{2,32}$'),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ------------------------------------------------------------- assignments
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  created_by uuid not null references public.profiles(id),
  title text not null check (char_length(title) between 3 and 100),
  skills smallint[] not null check (cardinality(skills) between 1 and 5 and skills <@ array[1,2,3,4,5]::smallint[]),
  map smallint check (map between 1 and 6),
  question_ids text[] not null check (cardinality(question_ids) between 1 and 30),
  bank_version text not null,
  objective text check (char_length(objective) <= 300),
  instructions text check (char_length(instructions) <= 1000),
  goal_accuracy numeric(4,3) not null default 0.7 check (goal_accuracy between 0 and 1),
  starts_at timestamptz not null default now(),
  due_at timestamptz,
  status text not null default 'active' check (status in ('active','closed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_at is null or due_at > starts_at)
);
create index assignments_class_idx on public.assignments(class_id, status);
alter table public.question_attempts add constraint question_attempts_assignment_fk foreign key (assignment_id) references public.assignments(id) on delete set null;
alter table public.game_sessions add constraint game_sessions_assignment_fk foreign key (assignment_id) references public.assignments(id) on delete set null;

create table public.assignment_results (
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  total smallint not null,
  attempted smallint not null default 0,
  solved smallint not null default 0,
  first_try smallint not null default 0,
  after_retry smallint not null default 0,
  hints_used integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  on_time boolean,
  accuracy numeric(5,4),
  goal_met boolean,
  updated_at timestamptz not null default now(),
  primary key (assignment_id, student_id)
);

-- ------------------------------------------------------------ notifications
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('teacher_approved','teacher_rejected','account_status','class_invitation','assignment_new','assignment_updated','assignment_due','assignment_done','achievement','zone_complete','maintenance','game_update','info')),
  title text not null check (char_length(title) <= 120),
  body text check (char_length(body) <= 500),
  link text check (char_length(link) <= 200),
  ref_key text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, read_at, created_at desc);
create unique index notifications_dedupe on public.notifications(user_id, kind, ref_key) where ref_key is not null;

-- -------------------------------------------------------- account recovery
create table public.recovery_requests (
  id uuid primary key default gen_random_uuid(),
  username text not null check (char_length(username) <= 40),
  contact_note text not null check (char_length(contact_note) between 5 and 500),
  submitted_by uuid references public.profiles(id),
  status text not null default 'open' check (status in ('open','verified_reset','rejected','closed')),
  admin_note text check (char_length(admin_note) <= 500),
  handled_by uuid references public.profiles(id),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------- audit
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id),
  action text not null,
  target_type text not null,
  target_id text,
  before_state jsonb,
  after_state jsonb,
  reason text,
  result text not null default 'success',
  created_at timestamptz not null default now()
);
create index audit_logs_time_idx on public.audit_logs(created_at desc);

-- ------------------------------------------------------------ rate limits
create table private.rate_events (
  key text not null,
  at timestamptz not null default now()
);
create index rate_events_key_idx on private.rate_events(key, at);

-- =================================================================== helpers
create or replace function private.rate_ok(p_key text, p_max int, p_window interval)
returns boolean language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from private.rate_events where key = p_key and at < now() - p_window;
  select count(*) into n from private.rate_events where key = p_key;
  if n >= p_max then return false; end if;
  insert into private.rate_events(key) values (p_key);
  return true;
end $$;

create or replace function private.my_profile()
returns public.profiles language sql stable security definer set search_path = '' as $$
  select p.* from public.profiles p where p.id = auth.uid()
$$;

create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
     and (coalesce(auth.jwt()->>'aal','aal1') = 'aal2'
          or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'))
$$;
create or replace function private.is_teacher() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'teacher' and p.status = 'active')
$$;
create or replace function private.is_student() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'student' and p.status = 'active')
$$;
create or replace function private.not_locked() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.status <> 'locked')
$$;
create or replace function private.teaches(p_class uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (select 1 from public.classes c where c.id = p_class and c.owner_id = auth.uid())
$$;
create or replace function private.member_of(p_class uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_student() and exists (select 1 from public.class_members m where m.class_id = p_class and m.student_id = auth.uid())
$$;
create or replace function private.teaches_student(p_student uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_teacher() and exists (
    select 1 from public.class_members m join public.classes c on c.id = m.class_id
    where m.student_id = p_student and c.owner_id = auth.uid())
$$;
create or replace function private.audit(p_action text, p_type text, p_target text, p_before jsonb, p_after jsonb, p_reason text, p_result text default 'success')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs(actor_id, action, target_type, target_id, before_state, after_state, reason, result)
  values (auth.uid(), p_action, p_type, p_target, p_before, p_after, p_reason, p_result)
$$;
create or replace function private.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text default null, p_ref text default null)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications(user_id, kind, title, body, link, ref_key)
  values (p_user, p_kind, p_title, p_body, p_link, p_ref)
  on conflict (user_id, kind, ref_key) where ref_key is not null do nothing
$$;
revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated, anon;
grant execute on function private.is_admin(), private.is_teacher(), private.is_student(), private.not_locked(),
  private.teaches(uuid), private.member_of(uuid), private.teaches_student(uuid) to authenticated;

create or replace function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch();
create trigger classes_touch before update on public.classes for each row execute function private.touch();
create trigger assignments_touch before update on public.assignments for each row execute function private.touch();

-- ============================================== new auth user -> profile
-- Students: only the student-signup Edge Function (service role) can create
-- accounts in the reserved namespace; it sets app_metadata, which end users
-- cannot write. Anything else in that namespace is rejected.
-- Email sign-ups become TEACHER/PENDING (if they asked to be a teacher) or a
-- role-less account. Nobody becomes ADMIN automatically.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  is_student_ns boolean := lower(new.email) like '%@student.phaodaicokhi.invalid';
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  app jsonb := coalesce(new.raw_app_meta_data, '{}'::jsonb);
begin
  if is_student_ns then
    if app->>'pdk_flow' is distinct from 'student-signup' then
      raise exception 'Student accounts must be created through the game sign-up.' using errcode = '42501';
    end if;
    insert into public.profiles(id, role, status, username, display_name, self_class, nickname)
    values (new.id, 'student', 'active', app->>'pdk_username', left(app->>'pdk_name', 80),
            nullif(left(app->>'pdk_class', 40), ''), left(app->>'pdk_username', 24));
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
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

-- ======================================================== RLS + privileges
alter table public.profiles enable row level security;
alter table public.question_bank enable row level security;
alter table public.classes enable row level security;
alter table public.class_join_codes enable row level security;
alter table public.class_members enable row level security;
alter table public.class_invitations enable row level security;
alter table public.game_progress enable row level security;
alter table public.game_sessions enable row level security;
alter table public.question_attempts enable row level security;
alter table public.student_achievements enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_results enable row level security;
alter table public.notifications enable row level security;
alter table public.recovery_requests enable row level security;
alter table public.audit_logs enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- profiles: read own; teachers read students in their classes; admins read all.
grant select on public.profiles to authenticated;
grant update (display_name, nickname, self_class, school, leaderboard_opt_out) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated using (
  id = (select auth.uid()) or (select private.is_admin()) or (role = 'student' and private.teaches_student(id)));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status <> 'locked') with check (id = (select auth.uid()));

-- question bank: metadata readable, answers never exposed.
grant select (id, map, skill, qtype, difficulty, prompt, bank_version) on public.question_bank to anon, authenticated;
create policy question_bank_read on public.question_bank for select to anon, authenticated using (true);

-- classes
grant select, insert, update on public.classes to authenticated;
create policy classes_select on public.classes for select to authenticated using (
  (owner_id = (select auth.uid()) and (select private.is_teacher())) or (select private.is_admin()) or private.member_of(id));
create policy classes_insert on public.classes for insert to authenticated with check (
  owner_id = (select auth.uid()) and (select private.is_teacher()));
create policy classes_update on public.classes for update to authenticated
  using (owner_id = (select auth.uid()) and (select private.is_teacher()))
  with check (owner_id = (select auth.uid()));

grant select on public.class_join_codes to authenticated;
create policy join_codes_select on public.class_join_codes for select to authenticated using (private.teaches(class_id) or (select private.is_admin()));

grant select, delete on public.class_members to authenticated;
create policy members_select on public.class_members for select to authenticated using (
  (student_id = (select auth.uid()) and (select private.not_locked())) or private.teaches(class_id) or (select private.is_admin()));
create policy members_delete on public.class_members for delete to authenticated using (
  private.teaches(class_id) or (student_id = (select auth.uid()) and (select private.is_student())));

grant select on public.class_invitations to authenticated;
create policy invitations_select on public.class_invitations for select to authenticated using (
  (student_id = (select auth.uid()) and (select private.is_student())) or private.teaches(class_id) or (select private.is_admin()));

grant select on public.game_progress to authenticated;
create policy progress_select on public.game_progress for select to authenticated using (user_id = (select auth.uid()) and (select private.not_locked()));

grant select on public.game_sessions to authenticated;
create policy sessions_select on public.game_sessions for select to authenticated using (
  (user_id = (select auth.uid()) and (select private.not_locked())) or private.teaches_student(user_id) or (select private.is_admin()));

grant select on public.question_attempts to authenticated;
create policy attempts_select on public.question_attempts for select to authenticated using (
  (user_id = (select auth.uid()) and (select private.not_locked())) or private.teaches_student(user_id) or (select private.is_admin()));

grant select on public.student_achievements to authenticated;
create policy achievements_select on public.student_achievements for select to authenticated using (
  (user_id = (select auth.uid()) and (select private.not_locked())) or private.teaches_student(user_id) or (select private.is_admin()));

grant select on public.assignments to authenticated;
create policy assignments_select on public.assignments for select to authenticated using (
  private.teaches(class_id) or private.member_of(class_id) or (select private.is_admin()));

grant select on public.assignment_results to authenticated;
create policy results_select on public.assignment_results for select to authenticated using (
  (student_id = (select auth.uid()) and (select private.is_student())) or
  exists (select 1 from public.assignments a where a.id = assignment_id and private.teaches(a.class_id)) or (select private.is_admin()));

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_select on public.notifications for select to authenticated using (user_id = (select auth.uid()) and (select private.not_locked()));
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and (select private.not_locked())) with check (user_id = (select auth.uid()));

grant select on public.recovery_requests to authenticated;
create policy recovery_select on public.recovery_requests for select to authenticated using ((select private.is_admin()));

grant select on public.audit_logs to authenticated;
create policy audit_select on public.audit_logs for select to authenticated using ((select private.is_admin()));
