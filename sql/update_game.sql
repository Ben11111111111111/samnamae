-- =====================================================================
-- 우리집 공부방 추가 SQL: 누적 공부시간 + 게임 놀이터 기록
-- (setup.sql, update_family.sql 다음에 한 번 실행 · 여러 번 실행해도 안전)
-- Supabase > SQL Editor > New query 에 전체 붙여넣고 Run
-- =====================================================================

-- 날마다 공부한 시간 (초). 과제 + 게임, 실제로 화면을 보며 누르고 있는 시간만
create table if not exists public.study_log (
  kid_id bigint not null references public.kids(id) on delete cascade,
  day date not null,
  secs int not null default 0,
  game_secs int not null default 0,
  updated_at timestamptz default now(),
  primary key (kid_id, day)
);

-- 게임 점수
create table if not exists public.game_scores (
  id bigint generated always as identity primary key,
  kid_id bigint not null references public.kids(id) on delete cascade,
  day date not null,
  game text not null check (game in ('pop', 'rocket', 'match', 'spell')),
  score int not null check (score between 0 and 100000),
  cleared boolean not null default false,
  created_at timestamptz default now()
);
create index if not exists game_scores_kid on public.game_scores (kid_id, game, day);

alter table public.study_log enable row level security;
alter table public.game_scores enable row level security;
revoke all on public.study_log, public.game_scores from anon;
grant select on public.study_log to authenticated;
grant select, insert on public.game_scores to authenticated;
grant delete on public.game_scores, public.study_log to authenticated;

drop policy if exists "공부시간 보기" on public.study_log;
create policy "공부시간 보기" on public.study_log for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "공부시간 지우기" on public.study_log;
create policy "공부시간 지우기" on public.study_log for delete to authenticated using ((select public.is_parent()));

drop policy if exists "게임 점수 보기" on public.game_scores;
create policy "게임 점수 보기" on public.game_scores for select to authenticated
  using ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "게임 점수 남기기" on public.game_scores;
create policy "게임 점수 남기기" on public.game_scores for insert to authenticated
  with check ((select public.is_parent()) or (select public.is_family()) or kid_id = (select public.my_kid_id()));
drop policy if exists "게임 점수 지우기" on public.game_scores;
create policy "게임 점수 지우기" on public.game_scores for delete to authenticated using ((select public.is_parent()));

-- 공부시간 더하기: 한 번에 최대 2분까지만 더해서 (잘못 많이 쌓이지 않게), 하루 최대 12시간
create or replace function public.add_study_secs(p_kid bigint, p_day date, p_secs int, p_game_secs int default 0)
returns void language plpgsql security definer set search_path = public as $$
declare s int := greatest(0, least(coalesce(p_secs, 0), 120));
        g int := greatest(0, least(coalesce(p_game_secs, 0), s));
begin
  if not (public.is_parent() or public.is_family() or p_kid = public.my_kid_id()) then raise exception '권한이 없어요'; end if;
  if p_day < (now() at time zone 'Asia/Seoul')::date - 1 or p_day > (now() at time zone 'Asia/Seoul')::date then return; end if;
  if s = 0 then return; end if;
  insert into public.study_log as l (kid_id, day, secs, game_secs, updated_at) values (p_kid, p_day, s, g, now())
  on conflict (kid_id, day) do update set
    secs = least(l.secs + excluded.secs, 43200),
    game_secs = least(l.game_secs + excluded.game_secs, 43200),
    updated_at = now();
end $$;
revoke all on function public.add_study_secs(bigint, date, int, int) from public, anon;
grant execute on function public.add_study_secs(bigint, date, int, int) to authenticated;
