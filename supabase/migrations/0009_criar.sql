-- Criar: imagens geradas por IA (OpenAI) em conversas por cliente.
-- A imagem é gerada no servidor do site; o banco só guarda o pedido e o arquivo resultante.
-- Limite mensal por cliente para as pessoas do cliente (a agência não tem limite).

alter table public.clients add column if not exists ai_monthly_limit integer not null default 30
  check (ai_monthly_limit between 0 and 10000);

create table if not exists public.creations (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  thread_id text not null,
  prompt text not null check (length(prompt) between 1 and 4000),
  size text not null default '1024x1536' check (size in ('1024x1024', '1024x1536', '1536x1024')),
  src text,
  source_kind text check (source_kind in ('ideia', 'pedido')),
  source_id text,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists creations_client_idx on public.creations (client_id, created_at desc);
create index if not exists creations_thread_idx on public.creations (thread_id, created_at);

alter table public.creations enable row level security;

drop policy if exists "agencia: tudo" on public.creations;
create policy "agencia: tudo" on public.creations for all to authenticated
  using (public.is_agency()) with check (public.is_agency());

-- O cliente vê as criações da própria empresa. Criar e concluir só pelas funções abaixo.
drop policy if exists "cliente: ler" on public.creations;
create policy "cliente: ler" on public.creations for select to authenticated
  using (client_id = public.my_client() and src is not null);

grant select, insert, update, delete on public.creations to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.creations;
exception when duplicate_object then null;
end $$;

-- Reserva uma geração (confere acesso e limite do mês). Devolve o id da criação.
create or replace function public.creation_reserve(
  p_client text, p_thread text, p_prompt text, p_size text, p_source_kind text default null, p_source_id text default null
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_id text := 'cr-' || replace(gen_random_uuid()::text, '-', '');
  v_limit integer;
  v_used integer;
begin
  if auth.uid() is null or not public.can_see_client(p_client) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_thread !~ '^[a-zA-Z0-9_-]{4,64}$' then raise exception 'Conversa inválida.'; end if;
  if not public.is_agency() then
    select ai_monthly_limit into v_limit from public.clients where id = p_client;
    -- Conta as concluídas do mês e as que estão sendo geradas agora.
    select count(*) into v_used from public.creations
     where client_id = p_client and created_at >= date_trunc('month', now())
       and (src is not null or created_at > now() - interval '5 minutes');
    if v_used >= coalesce(v_limit, 0) then
      raise exception 'Limite de % imagens por mês atingido. Fale com a agência.', coalesce(v_limit, 0);
    end if;
  end if;
  insert into public.creations (id, client_id, thread_id, prompt, size, source_kind, source_id, created_by)
  values (v_id, p_client, p_thread, left(btrim(p_prompt), 4000), p_size, p_source_kind, p_source_id, auth.uid());
  return v_id;
end;
$$;

-- Conclui a geração com o arquivo salvo no Storage.
create or replace function public.creation_attach(p_id text, p_src text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_src !~ '^sb:[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$' then raise exception 'Arquivo inválido.'; end if;
  update public.creations set src = p_src
   where id = p_id and created_by = auth.uid() and src is null
     and split_part(substr(p_src, 4), '/', 1) = client_id;
  if not found then raise exception 'Criação não encontrada.'; end if;
end;
$$;

-- Desfaz a reserva quando a geração falha (não conta no limite).
create or replace function public.creation_cancel(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.creations where id = p_id and created_by = auth.uid() and src is null;
end;
$$;

-- Quanto o cliente já usou no mês (para mostrar na tela).
create or replace function public.creation_usage(p_client text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  v_limit integer;
  v_used integer;
begin
  if not public.can_see_client(p_client) then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select ai_monthly_limit into v_limit from public.clients where id = p_client;
  select count(*) into v_used from public.creations
   where client_id = p_client and created_at >= date_trunc('month', now()) and src is not null;
  return json_build_object('used', v_used, 'limit', v_limit);
end;
$$;

revoke execute on function public.creation_reserve(text, text, text, text, text, text) from public, anon;
revoke execute on function public.creation_attach(text, text) from public, anon;
revoke execute on function public.creation_cancel(text) from public, anon;
revoke execute on function public.creation_usage(text) from public, anon;
grant execute on function public.creation_reserve(text, text, text, text, text, text) to authenticated;
grant execute on function public.creation_attach(text, text) to authenticated;
grant execute on function public.creation_cancel(text) to authenticated;
grant execute on function public.creation_usage(text) to authenticated;
