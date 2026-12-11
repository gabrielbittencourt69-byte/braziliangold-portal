-- ImageFrame: a agência liga/desliga e limita por cliente; pedidos aceitam referência de estilo e logo.

alter table public.clients add column if not exists ai_enabled boolean not null default true;

alter table public.creations
  add column if not exists style_src text,
  add column if not exists logo_src text;

alter table public.creations drop constraint if exists creations_style_src_check;
alter table public.creations add constraint creations_style_src_check check (style_src is null or style_src ~ '^sb:[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$');
alter table public.creations drop constraint if exists creations_logo_src_check;
alter table public.creations add constraint creations_logo_src_check check (logo_src is null or logo_src ~ '^sb:[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$');

-- Quantas imagens o cliente já pediu no mês (originais e revisões; as que falharam não contam).
create or replace function public.creation_month_count(p_client text) returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.creations
   where client_id = p_client and status <> 'erro' and created_at >= date_trunc('month', now());
$$;
revoke execute on function public.creation_month_count(text) from public, anon;
grant execute on function public.creation_month_count(text) to authenticated;

create or replace function public._creation_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.creations%rowtype;
  c public.clients%rowtype;
begin
  if new.thread_id !~ '^[a-zA-Z0-9_-]{4,64}$' then raise exception 'Conversa inválida.'; end if;
  if (new.base_src is not null and split_part(substr(new.base_src, 4), '/', 1) <> new.client_id)
     or (new.style_src is not null and split_part(substr(new.style_src, 4), '/', 1) <> new.client_id)
     or (new.logo_src is not null and split_part(substr(new.logo_src, 4), '/', 1) <> new.client_id) then
    raise exception 'Imagem anexada inválida.';
  end if;
  if new.parent_id is null then
    new.revision := 0;
  else
    select * into p from public.creations where id = new.parent_id;
    if not found or p.client_id <> new.client_id then raise exception 'Imagem não encontrada.'; end if;
    if p.status <> 'pronta' then raise exception 'A imagem ainda não ficou pronta.'; end if;
    new.revision := p.revision + 1;
    new.thread_id := p.thread_id;
    new.size := p.size;
    if new.revision > 3 and not public.is_agency() then
      raise exception 'Esta imagem já usou as 3 revisões.';
    end if;
  end if;
  if not public.is_agency() then
    select * into c from public.clients where id = new.client_id;
    if not coalesce(c.ai_enabled, false) then
      raise exception 'O ImageFrame está desativado para a sua empresa. Fale com a agência.';
    end if;
    if public.creation_month_count(new.client_id) >= coalesce(c.ai_monthly_limit, 0) then
      raise exception 'Limite de % imagens por mês atingido. Fale com a agência.', coalesce(c.ai_monthly_limit, 0);
    end if;
    new.status := 'fila';
    new.src := null;
    new.error := null;
  end if;
  return new;
end;
$$;
revoke execute on function public._creation_before_insert() from public, anon, authenticated;
