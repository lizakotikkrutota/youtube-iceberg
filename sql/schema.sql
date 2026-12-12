-- YouTube Айсберг: таблица записей о видео в Supabase.
-- Запускать один раз целиком в Supabase → SQL Editor.
-- Файл лежит не в папке supabase/, чтобы GitHub-интеграция Supabase не применила его сама.

begin;

-- 1. Проверка тайм-кодов: список объектов { id: строка, time: целое ≥ 0, note: строка }
create function public.timecodes_valid(tc jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when tc is null or jsonb_typeof(tc) <> 'array' then false
    when jsonb_array_length(tc) > 500 then false
    else not exists (
      select 1
      from jsonb_array_elements(tc) as e(item)
      where case
        when jsonb_typeof(e.item) <> 'object' then true
        when jsonb_typeof(e.item -> 'id') is distinct from 'string' then true
        when jsonb_typeof(e.item -> 'note') is distinct from 'string' then true
        when char_length(e.item ->> 'note') > 2000 then true
        when jsonb_typeof(e.item -> 'time') is distinct from 'number' then true
        when (e.item ->> 'time')::numeric < 0 then true
        when (e.item ->> 'time')::numeric <> trunc((e.item ->> 'time')::numeric) then true
        else false
      end
    )
  end;
$$;

-- 2. Таблица записей
create table public.entries (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null default auth.uid()
                          references auth.users (id) on delete cascade,
  video_id    text        not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  url         text        generated always as ('https://www.youtube.com/watch?v=' || video_id) stored,
  title       text        not null check (char_length(title) between 1 and 300),
  author      text        not null default '' check (char_length(author) <= 200),
  rating      smallint    not null check (rating between 1 and 5),
  thoughts    text        not null default '' check (char_length(thoughts) <= 50000),
  timecodes   jsonb       not null default '[]'::jsonb check (public.timecodes_valid(timecodes)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- у одного пользователя одна запись на видео
  unique (user_id, video_id)
);

-- 3. updated_at обновляется сам при каждом изменении
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger entries_set_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

-- 4. Права: гостю и всем остальным — ничего, вошедшему пользователю — только нужное
revoke all on table public.entries from public, anon, authenticated;

grant select, delete on table public.entries to authenticated;
-- created_at и updated_at ставит сервер: клиенту эти колонки при добавлении недоступны
grant insert (video_id, title, author, rating, thoughts, timecodes)
  on table public.entries to authenticated;
grant update (rating, thoughts, timecodes)
  on table public.entries to authenticated;

revoke all on function public.timecodes_valid(jsonb) from public, anon;
grant execute on function public.timecodes_valid(jsonb) to authenticated;
revoke all on function public.set_updated_at() from public, anon, authenticated;

-- 5. RLS: каждая строка доступна только своему владельцу
alter table public.entries enable row level security;

create policy "entries: читать свои"
  on public.entries for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "entries: добавлять свои"
  on public.entries for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "entries: менять свои"
  on public.entries for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "entries: удалять свои"
  on public.entries for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
