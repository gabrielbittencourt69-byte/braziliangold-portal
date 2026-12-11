-- Logo para fundo escuro e cor secundária da marca.
-- Só é necessária se a 0001 foi rodada antes destas colunas existirem; rodar de novo não faz nada.
alter table public.clients add column if not exists logo_dark_url text;
alter table public.clients add column if not exists accent_color text;