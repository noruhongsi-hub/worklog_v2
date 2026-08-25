-- 업무일지 앱 기능 확장에 따른 Supabase 스키마 마이그레이션
-- Supabase 대시보드 → SQL Editor에서 그대로 실행하세요.
-- 이미 있는 컬럼은 건너뛰도록 IF NOT EXISTS를 사용했으므로 여러 번 실행해도 안전합니다.

-- 1) projects 테이블: 카테고리 컬럼 추가
alter table public.projects
  add column if not exists category text;

-- 2) work_items 테이블: 담당/정산 관련 컬럼 추가
alter table public.work_items
  add column if not exists assignee text,
  add column if not exists instructor text,
  add column if not exists budget numeric default 0,
  add column if not exists expected_revenue numeric default 0,
  add column if not exists tax_invoice_date date,
  add column if not exists payment_due_date date,
  add column if not exists received_date date;

-- 확인용: 컬럼이 잘 추가되었는지 조회
-- select column_name, data_type from information_schema.columns
-- where table_name in ('projects', 'work_items') order by table_name, ordinal_position;
