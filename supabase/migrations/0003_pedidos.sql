-- Aba Pedido: o cliente pede artes; a agência acompanha em Pedidos.

create table if not exists public.art_requests (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  requester_name text not null,
  interests text[] not null default '{}',
  message text not null default '',
  confidential boolean not null default false,
  status text not null default 'novo' check (status in ('novo', 'producao', 'entregue')),
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists art_requests_client_idx on public.art_requests (client_id, created_at desc);

alter table public.art_requests enable row level security;

drop policy if exists "agencia: tudo" on public.art_requests;
create policy "agencia: tudo" on public.art_requests for all to authenticated
  using (public.is_agency()) with check (public.is_agency());

drop policy if exists "cliente: ler" on public.art_requests;
create policy "cliente: ler" on public.art_requests for select to authenticated
  using (client_id = public.my_client());

-- O cliente só cria pedidos novos em nome próprio; mudar a situação é da agência.
drop policy if exists "cliente: pedir arte" on public.art_requests;
create policy "cliente: pedir arte" on public.art_requests for insert to authenticated
  with check (client_id = public.my_client() and created_by = auth.uid() and status = 'novo');

do $$
begin
  alter publication supabase_realtime add table public.art_requests;
exception when duplicate_object then null;
end $$;

-- O cliente também pode avisar a agência sobre um pedido novo.
create or replace function public.notify_side(
  p_client text, p_to text, p_type text, p_title text, p_body text, p_href text, p_post text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_see_client(p_client) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_to not in ('client', 'agency') then
    raise exception 'Destino inválido';
  end if;
  if not public.is_agency() and (p_to <> 'agency' or p_type not in ('catalogo', 'pedido')) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_href !~ '^/[^/]' then
    raise exception 'Link inválido';
  end if;
  perform public._notify(p_client, p_to, p_type, left(p_title, 200), left(p_body, 1000), p_href, p_post);
end;
$$;
