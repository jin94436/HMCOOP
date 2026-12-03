-- =========================================================
-- HM COOPERATIVE · 문의 관리용 Supabase 설정
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여넣고 Run 한 번.
-- 여러 번 실행해도 괜찮습니다.
-- =========================================================

-- 1. 문의 표 ------------------------------------------------
create table if not exists public.inquiries (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  types       text[]      not null default '{}',     -- 문의 유형 (여러 개)
  company     text,                                   -- 기업 / 브랜드명
  name        text        not null,                   -- 담당자명
  email       text        not null,
  phone       text,
  message     text        not null,
  agreed      boolean     not null default false,     -- 개인정보 동의
  files       jsonb       not null default '[]',      -- [{path, name, size, type}]
  status      text        not null default 'new'
              check (status in ('new', 'checking', 'done')),  -- 신규 / 확인 중 / 답변 완료
  memo        text                                    -- 관리자 메모 (고객에게 안 보임)
);

-- 2. 관리자 목록 --------------------------------------------
-- 여기에 들어 있는 계정만 문의를 볼 수 있습니다.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- 3. 접근 권한 + 규칙 (RLS) ---------------------------------
-- 새 프로젝트는 표를 만들어도 웹에서 쓸 권한이 자동으로 안 붙으므로 직접 줍니다.
grant insert on public.inquiries to anon, authenticated;
grant select, update, delete on public.inquiries to authenticated;
grant select on public.admin_users to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.inquiries   enable row level security;
alter table public.admin_users enable row level security;

drop policy if exists "누구나 문의 접수" on public.inquiries;
create policy "누구나 문의 접수" on public.inquiries
  for insert to anon, authenticated
  with check (status = 'new' and memo is null and agreed = true);

drop policy if exists "관리자만 조회" on public.inquiries;
create policy "관리자만 조회" on public.inquiries
  for select to authenticated using (public.is_admin());

drop policy if exists "관리자만 수정" on public.inquiries;
create policy "관리자만 수정" on public.inquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "관리자만 삭제" on public.inquiries;
create policy "관리자만 삭제" on public.inquiries
  for delete to authenticated using (public.is_admin());

drop policy if exists "관리자 본인 확인" on public.admin_users;
create policy "관리자 본인 확인" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- 4. 첨부 파일 보관함 (비공개, 파일당 30MB) -----------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('inquiry-files', 'inquiry-files', false, 31457280)
on conflict (id) do update set public = false, file_size_limit = 31457280;

drop policy if exists "누구나 첨부 업로드" on storage.objects;
create policy "누구나 첨부 업로드" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'inquiry-files');

drop policy if exists "관리자만 첨부 보기" on storage.objects;
create policy "관리자만 첨부 보기" on storage.objects
  for select to authenticated
  using (bucket_id = 'inquiry-files' and public.is_admin());

drop policy if exists "관리자만 첨부 삭제" on storage.objects;
create policy "관리자만 첨부 삭제" on storage.objects
  for delete to authenticated
  using (bucket_id = 'inquiry-files' and public.is_admin());

-- =========================================================
-- 5. 관리자 계정 등록 (계정을 만든 뒤 따로 실행)
--    Authentication > Users > Add user 로 이메일·비밀번호 계정을 만들고,
--    아래 이메일을 바꿔서 실행하세요.
-- =========================================================
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = '관리자이메일@example.com'
-- on conflict do nothing;
