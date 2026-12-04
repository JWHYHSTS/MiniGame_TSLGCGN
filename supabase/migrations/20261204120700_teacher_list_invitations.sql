-- Teachers see the invitations of their own classes with the username they typed
-- (the student is not yet a member, so RLS on profiles would hide the name).
create or replace function public.teacher_list_invitations(p_class uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not (private.teaches(p_class) or private.is_admin()) then raise exception 'not authorized' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'username', p.username, 'display_name', p.display_name,
      'status', i.status, 'created_at', i.created_at, 'responded_at', i.responded_at) order by i.created_at desc), '[]'::jsonb)
    from public.class_invitations i join public.profiles p on p.id = i.student_id where i.class_id = p_class);
end $$;
revoke all on function public.teacher_list_invitations(uuid) from public, anon;
grant execute on function public.teacher_list_invitations(uuid) to authenticated;
