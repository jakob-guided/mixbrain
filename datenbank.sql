-- Mixbrain – Datenspeicher einrichten.
-- Einmal im SQL-Editor des eigenen Supabase-Projekts ausführen.
--
-- Eine Tabelle für alles. Mixbrain denkt in Sammlungen freier Objekte
-- (songs, transitions, sets, playlists, kandidaten, meta, inbox); ein eigenes
-- Schema je Sammlung müsste bei jeder Feldänderung in der App nachgezogen
-- werden. Darum: Sammlung, Schlüssel, Inhalt als JSON.

create table if not exists public.docs (
  owner        uuid        not null default auth.uid()
                           references auth.users(id) on delete cascade,
  coll         text        not null,
  id           text        not null,
  data         jsonb       not null default '{}'::jsonb,
  -- Nur für den Posteingang: wer ein Paket gerade verarbeitet, damit zwei
  -- offene Fenster dasselbe nicht doppelt importieren.
  lease_holder text,
  lease_until  timestamptz,
  updated_at   timestamptz not null default now(),
  primary key (owner, coll, id)
);

-- Die Seite liest immer eine ganze Sammlung am Stück.
create index if not exists docs_owner_coll on public.docs (owner, coll);

-- Ohne das hier wäre mit dem anon-Schlüssel aus dem Quelltext jedes Brain
-- für jeden lesbar. Die Regel ist der eigentliche Schutz, nicht der Schlüssel.
alter table public.docs enable row level security;

drop policy if exists "nur die eigenen zeilen" on public.docs;
create policy "nur die eigenen zeilen" on public.docs
  for all
  using (owner = auth.uid())
  with check (owner = auth.uid());

-- Damit das iPhone mitbekommt, was der Mac gerade geändert hat.
alter table public.docs replica identity full;
do $$
begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null;
end $$;

-- Mitschreiben, wann zuletzt angefasst wurde.
create or replace function public.docs_beruehrt() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists docs_beruehrt on public.docs;
create trigger docs_beruehrt before update on public.docs
  for each row execute function public.docs_beruehrt();
