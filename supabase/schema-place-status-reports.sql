-- 장소 "정보 제보" · "실시간 상황" 제보 저장 (1회 실행, 재실행 안전)
--
-- 기존 tb_place_reports(관리자 신고 검토 · 마이페이지 "제보 이력" · 승인 시 포인트 지급 트리거)를
-- 그대로 쓰고, 장소(contentid)와 제보 유형만 컬럼으로 더한다.
--   - place_id 는 옛 tb_places(id) FK 라 현재 장소 키(tb_place.contentid)를 담을 수 없어 비워 둔다.
--   - content_id : tb_place.contentid (문자열)
--   - report_type: construction(공사 중) / facility_unavailable(시설 이용 불가) /
--                  temporary_closure(임시 휴무) / info_error(정보 오류)
--
-- 이 파일을 실행하기 전에도 앱은 동작한다: API 가 두 컬럼 없이 저장하고(content 앞에
-- "[유형] … (장소 ID n)" 표식을 붙임), 조회할 때 그 표식으로 다시 찾는다. 실행 후에는 컬럼·인덱스로 조회한다.

-- ── 0) 테이블이 없는 DB 대비 ─────────────────────────────
-- tb_place_reports 는 옛 schema-auth.sql 에만 정의돼 있어, 현재 운영 DB(tb_place 체계)에는
-- 만들어지지 않은 경우가 있다(2026-11-03 확인: PGRST205). 그러면 정보 제보·관리자 제보 검토·
-- 마이페이지 제보 이력이 모두 실패하므로 여기서 같은 구조로 만든다. 옛 tb_places 는 없을 수 있어
-- place_id 에는 FK 를 걸지 않는다.
do $$ begin
  create type public.report_status as enum ('pending', 'reviewing', 'approved', 'rejected');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.tb_place_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.tb_members(id) on delete cascade,
  place_id bigint,
  target_name text not null,
  content text not null,
  status public.report_status not null default 'pending',
  points_awarded int not null default 0,
  admin_note text,
  reviewed_by uuid references public.tb_members(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_place_reports_user on public.tb_place_reports(user_id);
create index if not exists idx_place_reports_status on public.tb_place_reports(status);

alter table public.tb_place_reports enable row level security;

drop policy if exists "reports_select" on public.tb_place_reports;
create policy "reports_select" on public.tb_place_reports
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "reports_insert_own" on public.tb_place_reports;
create policy "reports_insert_own" on public.tb_place_reports
  for insert with check (auth.uid() = user_id);

drop policy if exists "reports_admin_update" on public.tb_place_reports;
create policy "reports_admin_update" on public.tb_place_reports
  for update using (public.is_admin());

-- 제보 승인 시 포인트 부여 (schema-auth.sql 과 동일)
create or replace function public.award_report_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'approved'
     and (old.status is distinct from 'approved')
     and new.points_awarded = 0 then
    new.points_awarded := 50;
    insert into public.tb_user_point_events (user_id, amount, reason, ref_type, ref_id)
    values (new.user_id, 50, 'report_approved', 'report', new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists on_report_approved on public.tb_place_reports;
create trigger on_report_approved
  before update on public.tb_place_reports
  for each row execute function public.award_report_points();

-- ── 1) 장소·유형 컬럼 ─────────────────────────────────────
alter table public.tb_place_reports
  add column if not exists content_id text,
  add column if not exists report_type text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'tb_place_reports_report_type_check'
  ) then
    alter table public.tb_place_reports
      add constraint tb_place_reports_report_type_check
      check (
        report_type is null
        or report_type in ('construction', 'facility_unavailable', 'temporary_closure', 'info_error')
      );
  end if;
end $$;

create index if not exists idx_place_reports_content_recent
  on public.tb_place_reports (content_id, created_at desc)
  where content_id is not null;

-- 마이그레이션 전에 저장된 제보를 새 컬럼으로 옮긴다 (content 끝의 "(장소 ID n)" 표식 기준).
update public.tb_place_reports
set
  content_id = substring(content from '\(장소 ID (\d+)\)\s*$'),
  report_type = case substring(content from '^\[([^\]]+)\]')
    when '공사 중' then 'construction'
    when '시설 이용 불가' then 'facility_unavailable'
    when '임시 휴무' then 'temporary_closure'
    when '정보 오류' then 'info_error'
    else null
  end
where content_id is null
  and content ~ '\(장소 ID \d+\)\s*$';

-- 공개 조회는 서버 API(/api/places/reports)가 service role 로 하고, 작성자 정보는 내려주지 않는다.
-- 기존 RLS(본인·관리자만 select, 본인만 insert)는 그대로 둔다.
