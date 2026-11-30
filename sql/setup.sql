-- =====================================================================
-- 삼남매 학습관리 앱: 새 Supabase 프로젝트에 한 번 실행 (여러 번 실행해도 안전)
-- Supabase > SQL Editor > New query 에 전체 붙여넣고 Run
--  · 아빠 계정: 모든 아이 기록 보기·고치기
--  · 아이 계정: 자기 기록만 보기·쓰기
--  · 로그인 안 한 사람(공개 키만 가진 사람): 아무것도 못 봄
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- 표 ----------
create table if not exists public.parents (
  uid uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz default now()
);

create table if not exists public.kids (
  id bigint generated always as identity primary key,
  name text not null,
  grade int not null check (grade between 1 and 6),
  login_id text not null unique,
  auth_uid uuid unique references auth.users(id) on delete set null,
  photo text,
  sort int default 0,
  created_at timestamptz default now()
);

-- 아이별 매일 과제 설정
create table if not exists public.kid_settings (
  kid_id bigint primary key references public.kids(id) on delete cascade,
  en_book text default '',            -- 'builtin:3' 같은 기본 단어장 또는 올린 단어장 id
  en_per_day int default 10,
  math_kinds text[] default '{}',
  math_count int default 20,
  read_on boolean default true,
  rest_days text default '',          -- 쉬는 요일 (예: '일' 또는 '토,일')
  updated_at timestamptz default now()
);
alter table public.kid_settings add column if not exists read_on boolean default true;

-- 가족 공통 포인트 규칙 (한 줄)
create table if not exists public.family_settings (
  id int primary key default 1 check (id = 1),
  pt_subject numeric default 1,
  pt_bonus numeric default 1,
  goal numeric default 50,
  gift_note text default ''
);
insert into public.family_settings (id) values (1) on conflict (id) do nothing;

-- 하루 과제 (아이 앱이 그날 처음 열 때 설정대로 만듦)
create table if not exists public.tasks (
  id bigint generated always as identity primary key,
  kid_id bigint not null references public.kids(id) on delete cascade,
  day date not null,
  subject text not null check (subject in ('en', 'math', 'read')),
  spec jsonb default '{}'::jsonb,
  status text not null default 'todo' check (status in ('todo', 'done', 'late')),
  score int, total int, secs int,
  detail jsonb,
  done_at timestamptz,
  created_at timestamptz default now(),
  unique (kid_id, day, subject)
);
create index if not exists tasks_kid_day on public.tasks (kid_id, day);

create table if not exists public.points (
  id bigint generated always as identity primary key,
  kid_id bigint not null references public.kids(id) on delete cascade,
  day date not null,
  reason text not null,
  amount numeric not null,
  created_at timestamptz default now(),
  unique (kid_id, day, reason)
);

-- 아빠가 올린 단어장
create table if not exists public.wordbooks (
  id bigint generated always as identity primary key,
  name text not null unique,
  created_at timestamptz default now()
);
create table if not exists public.words (
  id bigint generated always as identity primary key,
  book_id bigint not null references public.wordbooks(id) on delete cascade,
  no int not null,
  en text not null,
  ko text not null
);
create index if not exists words_book on public.words (book_id, no);

-- ---------- 도우미 함수 ----------
create or replace function public.is_parent() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.parents where uid = auth.uid());
$$;

create or replace function public.my_kid_id() returns bigint
language sql stable security definer set search_path = public as $$
  select id from public.kids where auth_uid = auth.uid();
$$;

-- 처음 가입한 사람 한 명만 아빠가 됨 (이미 아빠가 있으면 아무 일 없음)
create or replace function public.claim_parent() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return false; end if;
  if not exists (select 1 from public.parents) then
    insert into public.parents (uid) values (auth.uid());
  end if;
  return exists (select 1 from public.parents where uid = auth.uid());
end $$;

-- 아빠가 아이 비밀번호를 새로 정함
create or replace function public.set_kid_password(p_kid bigint, p_pw text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_parent() then raise exception '아빠 계정만 할 수 있어요'; end if;
  if length(coalesce(p_pw, '')) < 6 then raise exception '비밀번호가 너무 짧아요'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_pw, extensions.gen_salt('bf')), updated_at = now()
   where id = (select auth_uid from public.kids where id = p_kid);
end $$;

revoke all on function public.set_kid_password(bigint, text) from public, anon;
grant execute on function public.is_parent(), public.my_kid_id(), public.claim_parent() to authenticated;
grant execute on function public.set_kid_password(bigint, text) to authenticated;

-- ---------- 보안 규칙 ----------
alter table public.parents enable row level security;
alter table public.kids enable row level security;
alter table public.kid_settings enable row level security;
alter table public.family_settings enable row level security;
alter table public.tasks enable row level security;
alter table public.points enable row level security;
alter table public.wordbooks enable row level security;
alter table public.words enable row level security;

revoke all on public.parents, public.kids, public.kid_settings, public.family_settings,
  public.tasks, public.points, public.wordbooks, public.words from anon;
grant select, insert, update, delete on public.kids, public.kid_settings, public.family_settings,
  public.tasks, public.points, public.wordbooks, public.words to authenticated;
grant select on public.parents to authenticated;

drop policy if exists "나 보기" on public.parents;
create policy "나 보기" on public.parents for select to authenticated using (uid = auth.uid());

drop policy if exists "아이 보기" on public.kids;
create policy "아이 보기" on public.kids for select to authenticated
  using ((select public.is_parent()) or auth_uid = auth.uid());
drop policy if exists "아이 관리" on public.kids;
create policy "아이 관리" on public.kids for all to authenticated
  using ((select public.is_parent())) with check ((select public.is_parent()));

drop policy if exists "설정 보기" on public.kid_settings;
create policy "설정 보기" on public.kid_settings for select to authenticated
  using ((select public.is_parent()) or kid_id = (select public.my_kid_id()));
drop policy if exists "설정 관리" on public.kid_settings;
create policy "설정 관리" on public.kid_settings for all to authenticated
  using ((select public.is_parent())) with check ((select public.is_parent()));

drop policy if exists "가족 설정 보기" on public.family_settings;
create policy "가족 설정 보기" on public.family_settings for select to authenticated using (true);
drop policy if exists "가족 설정 관리" on public.family_settings;
create policy "가족 설정 관리" on public.family_settings for update to authenticated
  using ((select public.is_parent())) with check ((select public.is_parent()));

drop policy if exists "과제 보기" on public.tasks;
create policy "과제 보기" on public.tasks for select to authenticated
  using ((select public.is_parent()) or kid_id = (select public.my_kid_id()));
drop policy if exists "과제 만들기" on public.tasks;
create policy "과제 만들기" on public.tasks for insert to authenticated
  with check ((select public.is_parent()) or kid_id = (select public.my_kid_id()));
drop policy if exists "과제 끝내기" on public.tasks;
create policy "과제 끝내기" on public.tasks for update to authenticated
  using ((select public.is_parent()) or kid_id = (select public.my_kid_id()))
  with check ((select public.is_parent()) or kid_id = (select public.my_kid_id()));
drop policy if exists "과제 지우기" on public.tasks;
create policy "과제 지우기" on public.tasks for delete to authenticated using ((select public.is_parent()));

drop policy if exists "포인트 보기" on public.points;
create policy "포인트 보기" on public.points for select to authenticated
  using ((select public.is_parent()) or kid_id = (select public.my_kid_id()));
drop policy if exists "포인트 받기" on public.points;
create policy "포인트 받기" on public.points for insert to authenticated
  with check ((select public.is_parent())
    or (kid_id = (select public.my_kid_id()) and amount >= 0 and amount <= 5 and reason !~ '^선물'));
drop policy if exists "포인트 관리" on public.points;
create policy "포인트 관리" on public.points for delete to authenticated using ((select public.is_parent()));

drop policy if exists "단어장 보기" on public.wordbooks;
create policy "단어장 보기" on public.wordbooks for select to authenticated using (true);
drop policy if exists "단어장 관리" on public.wordbooks;
create policy "단어장 관리" on public.wordbooks for all to authenticated
  using ((select public.is_parent())) with check ((select public.is_parent()));
drop policy if exists "단어 보기" on public.words;
create policy "단어 보기" on public.words for select to authenticated using (true);
drop policy if exists "단어 관리" on public.words;
create policy "단어 관리" on public.words for all to authenticated
  using ((select public.is_parent())) with check ((select public.is_parent()));

-- ---------- 아이 사진 (비공개 저장소) ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
drop policy if exists "사진 보기" on storage.objects;
create policy "사진 보기" on storage.objects for select to authenticated using (bucket_id = 'photos');
drop policy if exists "사진 올리기" on storage.objects;
create policy "사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select public.is_parent()));
drop policy if exists "사진 바꾸기" on storage.objects;
create policy "사진 바꾸기" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (select public.is_parent()));
drop policy if exists "사진 지우기" on storage.objects;
create policy "사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select public.is_parent()));
