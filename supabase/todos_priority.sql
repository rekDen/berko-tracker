-- Todos: Sterne-Priorität und manuelle Reihenfolge (Drag & Drop).
-- Im Supabase SQL Editor ausführen (auch in schema.sql enthalten).
alter table public.productivity_logs
  add column if not exists priority smallint not null default 0 check (priority between 0 and 5),
  add column if not exists position integer;
