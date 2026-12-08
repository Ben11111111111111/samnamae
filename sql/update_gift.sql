-- 🎁 선물 금액: 목표 포인트마다 ○원 상당 선물 (기본 2천원)
-- Supabase → SQL Editor에 붙여 넣고 Run 한 번. 여러 번 실행해도 괜찮아요.
alter table public.family_settings add column if not exists gift_won int not null default 2000 check (gift_won >= 0);
