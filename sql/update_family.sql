-- =====================================================================
-- 우리집 공부방 추가 SQL: 아이 로그인 없이 "가족 비밀번호" 한 번 → 이름만 눌러 들어가기
-- setup.sql 을 이미 실행한 프로젝트에 한 번 실행 (여러 번 실행해도 안전)
-- Supabase > SQL Editor > New query 에 전체 붙여넣고 Run
--  · 가족 계정(아이 폰용): 모든 아이 이름·사진·과제 보기, 과제 끝내기, 포인트 받기(0~5P)만
--  · 아빠 계정: 지금처럼 전부
--  · 로그인 안 한 사람: 아무것도 못 봄
-- =====================================================================

-- 아이 아이디는 이제 없어도 됨
alter table public.kids alter column login_id drop not null;

create table if not exists public.family_accounts (
  uid uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);
alter table public.family_accounts enable row level security;
revoke all on public.family_accounts from anon;
grant select on public.family_accounts to authenticated;
drop policy if exists "가족 계정 보기" on public.family_accounts;
create policy "가족 계정 보기" on public.family_accounts for select to authenticated
  using ((select public.is_parent()) or uid = auth.uid());

create or replace function public.is_family() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_accounts where uid = auth.uid());
$$;

-- 아빠가 방금 만든 가족 계정을 등록 (가족 계정은 하나만)
create or replace function public.register_family(p_uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_parent() then raise exception '아빠 계정만 할 수 있어요'; end if;
  if p_uid is null or exists (select 1 from public.parents where uid = p_uid) then raise exception '잘못된 계정이에요'; end if;
  delete from public.family_accounts where uid <> p_uid;
  insert into public.family_accounts (uid) values (p_uid) on conflict do nothing;
end $$;

-- 아빠가 가족 비밀번호를 바꿈 (이미 등록한 폰은 다시 넣어야 함)
create or replace function public.set_family_password(p_pw text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_parent() then raise exception '아빠 계정만 할 수 있어요'; end if;
  if length(coalesce(p_pw, '')) < 6 then raise exception '비밀번호가 너무 짧아요'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_pw, extensions.gen_salt('bf')), updated_at = now()
   where id in (select uid from public.family_accounts);
end $$;

revoke all on function public.register_family(uuid), public.set_family_password(text) from public, anon;
grant execute on function public.is_family() to authenticated;
grant execute on function public.register_family(uuid), public.set_family_password(text) to authenticated;

-- ---------- 보안 규칙에 가족 계정 더하기 ----------
drop policy if exists "아이 보기" on public.kids;
create policy "아이 보기" on public.kids for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or auth_uid = auth.uid());

drop policy if exists "설정 보기" on public.kid_settings;
create policy "설정 보기" on public.kid_settings for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));

drop policy if exists "과제 보기" on public.tasks;
create policy "과제 보기" on public.tasks for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "과제 만들기" on public.tasks;
create policy "과제 만들기" on public.tasks for insert to authenticated
  with check ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "과제 끝내기" on public.tasks;
create policy "과제 끝내기" on public.tasks for update to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()))
  with check ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));

drop policy if exists "포인트 보기" on public.points;
create policy "포인트 보기" on public.points for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "포인트 받기" on public.points;
create policy "포인트 받기" on public.points for insert to authenticated
  with check ((select public.is_parent())
    or (((select public.is_family()) or kid_id = (select public.my_kid_id())) and amount >= 0 and amount <= 5 and reason !~ '^선물'));
