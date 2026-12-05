begin;

create function public.school_health_roster(_school text, _class text default null)
returns jsonb language sql stable security definer set search_path='' as $$
  with eligible as (
    select c.id,c.name
    from public.classes c
    join public.school_years y on y.id=c.school_year_id and y.school_id=c.school_id
    where c.school_id=_school and y.is_active and c.is_active is distinct from false
  )
  select case when _class is null then jsonb_build_object(
    'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.name,c.id) from eligible c),'[]'::jsonb)
  ) when exists(select 1 from eligible where id=_class) then (
    select jsonb_build_object('students',coalesce(jsonb_agg(jsonb_build_object(
      'id',r.id,'first_name',r.first_name,'last_name',r.last_name,'birth_date',r.date_of_birth
    ) order by r.last_name,r.first_name,e.id),'[]'::jsonb))
    from public.student_class_enrollments e
    left join public.registry_students r on r.id=e.registry_student_id
      or (e.registry_student_id is null and r.ednevnik_student_id=e.student_id)
    where e.class_id=_class and e.status='ACTIVE'
  ) end
$$;

revoke all on function public.school_health_roster(text,text) from public,anon,authenticated;
grant execute on function public.school_health_roster(text,text) to service_role;

commit;
