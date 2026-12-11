-- Ideias e Referências: cliente e agência sugerem pautas e guardam inspirações.
-- A agência leva uma ideia para a Produção (vira card) ou a arquiva.

create table if not exists public.ideas (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('ideia', 'referencia')),
  title text not null check (length(title) between 1 and 160),
  note text not null default '' check (length(note) <= 2000),
  url text check (url is null or url ~* '^https?://'),
  src text,
  date date,
  status text not null default 'nova' check (status in ('nova', 'producao', 'arquivada')),
  post_id text references public.posts (id) on delete set null,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null
);
create index if not exists ideas_client_idx on public.ideas (client_id, created_at desc);

alter table public.ideas enable row level security;

drop policy if exists "agencia: tudo" on public.ideas;
create policy "agencia: tudo" on public.ideas for all to authenticated
  using (public.is_agency()) with check (public.is_agency());

drop policy if exists "cliente: ler" on public.ideas;
create policy "cliente: ler" on public.ideas for select to authenticated
  using (client_id = public.my_client());

-- O cliente só cria ideias novas em nome próprio e apaga as que ele mesmo enviou.
drop policy if exists "cliente: sugerir" on public.ideas;
create policy "cliente: sugerir" on public.ideas for insert to authenticated
  with check (client_id = public.my_client() and created_by = auth.uid() and status = 'nova' and post_id is null);

drop policy if exists "cliente: apagar o que enviou" on public.ideas;
create policy "cliente: apagar o que enviou" on public.ideas for delete to authenticated
  using (client_id = public.my_client() and created_by = auth.uid());

do $$
begin
  alter publication supabase_realtime add table public.ideas;
exception when duplicate_object then null;
end $$;

-- O cliente também pode avisar a agência sobre uma ideia nova.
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
  if not public.is_agency() and (p_to <> 'agency' or p_type not in ('catalogo', 'pedido', 'ideia')) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_href !~ '^/[^/]' then
    raise exception 'Link inválido';
  end if;
  perform public._notify(p_client, p_to, p_type, left(p_title, 200), left(p_body, 1000), p_href, p_post);
end;
$$;

grant select, insert, update, delete on public.ideas to authenticated;
