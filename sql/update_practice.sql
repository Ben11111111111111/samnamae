-- =====================================================================
-- 우리집 공부방 추가 SQL: 더 풀기 · 오답노트 · 한글 발음 켜기/끄기 · 추가 포인트 한도
-- (update_game.sql 다음에 한 번 실행 · 여러 번 실행해도 안전)
-- Supabase > SQL Editor > New query 에 전체 붙여넣고 Run
-- =====================================================================

-- 더 풀기·오답노트로 하루에 받을 수 있는 추가 포인트 (아빠 화면에서 바꿈)
alter table public.family_settings add column if not exists extra_cap numeric not null default 3;
-- 시험 통과 기준: 틀려도 되는 비율(%) · 기본 10% (영어 단어 시험·오답노트 시험)
alter table public.family_settings add column if not exists miss_ok_pct int not null default 10 check (miss_ok_pct between 0 and 100);
-- 영어 단어 옆 한글 발음 보이기 (아이별)
alter table public.kid_settings add column if not exists show_hangul boolean not null default true;

-- 오답노트: 틀린 영어 단어·수학 문제
create table if not exists public.wrong_notes (
  id bigint generated always as identity primary key,
  kid_id bigint not null references public.kids(id) on delete cascade,
  subject text not null check (subject in ('en', 'math')),
  key text not null check (length(key) between 1 and 200),
  data jsonb not null default '{}'::jsonb,
  miss int not null default 1,
  cleared boolean not null default false,
  last_wrong date,
  cleared_at timestamptz,
  created_at timestamptz default now(),
  unique (kid_id, subject, key)
);

-- 더 풀기: 날마다 과목별로 푼 문제 수
create table if not exists public.practice_log (
  kid_id bigint not null references public.kids(id) on delete cascade,
  day date not null,
  subject text not null check (subject in ('en', 'math', 'note')),
  right_n int not null default 0,
  total_n int not null default 0,
  updated_at timestamptz default now(),
  primary key (kid_id, day, subject)
);

alter table public.wrong_notes enable row level security;
alter table public.practice_log enable row level security;
revoke all on public.wrong_notes, public.practice_log from anon;
grant select, delete on public.wrong_notes, public.practice_log to authenticated;

drop policy if exists "오답노트 보기" on public.wrong_notes;
create policy "오답노트 보기" on public.wrong_notes for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "오답노트 지우기" on public.wrong_notes;
create policy "오답노트 지우기" on public.wrong_notes for delete to authenticated using ((select public.is_parent()));
drop policy if exists "더 풀기 보기" on public.practice_log;
create policy "더 풀기 보기" on public.practice_log for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "더 풀기 지우기" on public.practice_log;
create policy "더 풀기 지우기" on public.practice_log for delete to authenticated using ((select public.is_parent()));

-- 틀린 것 오답노트에 넣기 (이미 있으면 틀린 횟수 +1, 다시 오답노트로)
create or replace function public.note_wrong(p_kid bigint, p_subject text, p_key text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_parent() or public.is_family() or p_kid = public.my_kid_id()) then raise exception '권한이 없어요'; end if;
  if p_subject not in ('en', 'math') or coalesce(length(p_key), 0) not between 1 and 200 or length(p_data::text) > 2000 then return; end if;
  insert into public.wrong_notes as w (kid_id, subject, key, data, miss, cleared, last_wrong)
  values (p_kid, p_subject, p_key, coalesce(p_data, '{}'::jsonb), 1, false, (now() at time zone 'Asia/Seoul')::date)
  on conflict (kid_id, subject, key) do update set
    miss = least(w.miss + 1, 999), cleared = false, cleared_at = null, last_wrong = excluded.last_wrong, data = excluded.data;
end $$;

-- 오답노트 시험에서 맞힌 것 졸업
create or replace function public.note_clear(p_kid bigint, p_ids bigint[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_parent() or public.is_family() or p_kid = public.my_kid_id()) then raise exception '권한이 없어요'; end if;
  update public.wrong_notes set cleared = true, cleared_at = now() where kid_id = p_kid and id = any(p_ids);
end $$;

-- 더 풀기 문제 수 더하기 (한 번에 최대 50문제, 오늘·어제만)
create or replace function public.add_practice(p_kid bigint, p_day date, p_subject text, p_right int, p_total int)
returns void language plpgsql security definer set search_path = public as $$
declare t int := greatest(0, least(coalesce(p_total, 0), 50));
        r int := greatest(0, least(coalesce(p_right, 0), t));
begin
  if not (public.is_parent() or public.is_family() or p_kid = public.my_kid_id()) then raise exception '권한이 없어요'; end if;
  if p_subject not in ('en', 'math', 'note') or t = 0 then return; end if;
  if p_day < (now() at time zone 'Asia/Seoul')::date - 1 or p_day > (now() at time zone 'Asia/Seoul')::date then return; end if;
  insert into public.practice_log as l (kid_id, day, subject, right_n, total_n, updated_at) values (p_kid, p_day, p_subject, r, t, now())
  on conflict (kid_id, day, subject) do update set
    right_n = least(l.right_n + excluded.right_n, 100000), total_n = least(l.total_n + excluded.total_n, 100000), updated_at = now();
end $$;

revoke all on function public.note_wrong(bigint, text, text, jsonb) from public, anon;
revoke all on function public.note_clear(bigint, bigint[]) from public, anon;
revoke all on function public.add_practice(bigint, date, text, int, int) from public, anon;
grant execute on function public.note_wrong(bigint, text, text, jsonb) to authenticated;
grant execute on function public.note_clear(bigint, bigint[]) to authenticated;
grant execute on function public.add_practice(bigint, date, text, int, int) to authenticated;
