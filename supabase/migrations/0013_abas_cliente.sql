-- Abas do portal que a agência bloqueou para um cliente (endereços como '/calendario').
-- Vazio = tudo liberado. A agência vai liberando aos poucos.
alter table public.clients add column if not exists blocked_tabs text[] not null default '{}';
alter table public.clients drop constraint if exists clients_blocked_tabs_check;
alter table public.clients add constraint clients_blocked_tabs_check
  check (cardinality(blocked_tabs) <= 50 and array_to_string(blocked_tabs, ',') ~ '^(/[a-z]+(,/[a-z]+)*)?$');
