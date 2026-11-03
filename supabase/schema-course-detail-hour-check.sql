-- 코스 장소 일정의 종료 시각이 시작 시각보다 이르거나 같은 값으로 저장되는 문제를 DB에서도 막는다.
-- 증상: 코스 만들기/편집에서 starthour=15, endhour=10 같은 일정이 그대로 저장됐다(화면 검증 없음).
-- 해결:
--   1) tb_course_detail 에 CHECK 제약을 추가한다. 이미 저장된 잘못된 행 때문에 적용이 실패하지
--      않도록 NOT VALID 로 건다 — 새로 insert/update 되는 행부터 검사한다. 기존 행을 정리한 뒤
--      `alter table public.tb_course_detail validate constraint tb_course_detail_hour_range;` 로
--      전체 검증을 켤 수 있다.
--   2) 편집 저장 RPC(update_course_with_details, schema-course-update-atomic.sql)도 같은 규칙을
--      먼저 확인해, 위반 시 한국어 메시지로 예외를 던진다(트랜잭션 전체 롤백 → 기존 일정 보존).
-- 적용 순서: schema-course-update-atomic.sql 다음에 실행한다(같은 함수를 교체한다).

alter table public.tb_course_detail
  drop constraint if exists tb_course_detail_hour_range;

alter table public.tb_course_detail
  add constraint tb_course_detail_hour_range
  check (
    starthour between 0 and 23
    and endhour between 0 and 23
    and endhour > starthour
  ) not valid;

create or replace function public.update_course_with_details(
  p_course_id bigint,
  p_course_nm text,
  p_open_yn text,
  p_startdate date,
  p_enddate date,
  p_updater text,
  p_details jsonb
)
returns void
language plpgsql
as $$
declare
  bad_count int;
begin
  if p_startdate is not null and p_enddate is not null and p_enddate < p_startdate then
    raise exception '종료일이 시작일보다 빨라요.' using errcode = '22023';
  end if;

  select count(*) into bad_count
  from jsonb_array_elements(coalesce(p_details, '[]'::jsonb)) as item
  where (item->>'starthour') is null
     or (item->>'endhour') is null
     or (item->>'starthour')::int not between 0 and 23
     or (item->>'endhour')::int not between 0 and 23
     or (item->>'endhour')::int <= (item->>'starthour')::int;

  if bad_count > 0 then
    raise exception '종료 시각이 시작 시각보다 늦어야 해요(%곳 확인 필요).', bad_count
      using errcode = '22023';
  end if;

  update public.tb_course
  set course_nm = p_course_nm,
      open_yn = p_open_yn,
      startdate = p_startdate,
      enddate = p_enddate,
      updatetime = now(),
      updater = p_updater
  where course_id = p_course_id;

  if not found then
    raise exception 'course % not found or not permitted', p_course_id;
  end if;

  delete from public.tb_course_detail where course_id = p_course_id;

  insert into public.tb_course_detail (course_id, day, place_id, starthour, endhour)
  select
    p_course_id,
    (item->>'day')::int,
    (item->>'place_id')::int,
    (item->>'starthour')::int,
    (item->>'endhour')::int
  from jsonb_array_elements(coalesce(p_details, '[]'::jsonb)) as item;
end;
$$;

grant execute on function public.update_course_with_details(
  bigint, text, text, date, date, text, jsonb
) to authenticated;
