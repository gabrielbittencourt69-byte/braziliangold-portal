-- ImageFrame com fila: o cliente pede e aguarda; o robô da agência (Codex CLI no computador da agência)
-- gera a imagem e devolve. Cada imagem pode ter até 3 revisões pedidas pelo cliente.

alter table public.creations
  add column if not exists status text not null default 'pronta',
  add column if not exists parent_id text references public.creations (id) on delete set null,
  add column if not exists revision integer not null default 0,
  add column if not exists base_src text,
  add column if not exists error text,
  add column if not exists started_at timestamptz,
  add column if not exists finished_at timestamptz;

alter table public.creations drop constraint if exists creations_status_check;
alter table public.creations add constraint creations_status_check check (status in ('fila', 'gerando', 'pronta', 'erro'));
alter table public.creations drop constraint if exists creations_revision_check;
alter table public.creations add constraint creations_revision_check check (revision >= 0);
alter table public.creations drop constraint if exists creations_base_src_check;
alter table public.creations add constraint creations_base_src_check check (base_src is null or base_src ~ '^sb:[a-zA-Z0-9_-]+/[a-zA-Z0-9_.-]+$');

-- Uma revisão por imagem: a cadeia é original -> revisão 1 -> revisão 2 -> revisão 3.
create unique index if not exists creations_one_revision on public.creations (parent_id) where parent_id is not null;
create index if not exists creations_queue_idx on public.creations (status, created_at) where status in ('fila', 'gerando');

-- O cliente vê tudo da própria empresa (inclusive o que está na fila).
drop policy if exists "cliente: ler" on public.creations;
create policy "cliente: ler" on public.creations for select to authenticated
  using (client_id = public.my_client());

-- O cliente só cria pedidos na fila (o arquivo quem coloca é o robô da agência).
drop policy if exists "cliente: enviar criação" on public.creations;
create policy "cliente: enviar criação" on public.creations for insert to authenticated
  with check (client_id = public.my_client() and created_by = auth.uid() and status = 'fila' and src is null);

-- Confere cada pedido: revisão parte de uma imagem pronta do mesmo cliente, no máximo 3 para o cliente.
create or replace function public._creation_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  p public.creations%rowtype;
begin
  if new.thread_id !~ '^[a-zA-Z0-9_-]{4,64}$' then raise exception 'Conversa inválida.'; end if;
  if new.base_src is not null and split_part(substr(new.base_src, 4), '/', 1) <> new.client_id then
    raise exception 'Imagem de base inválida.';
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
    new.status := 'fila';
    new.src := null;
    new.error := null;
  end if;
  return new;
end;
$$;

drop trigger if exists creations_before_insert on public.creations;
create trigger creations_before_insert before insert on public.creations
  for each row execute function public._creation_before_insert();

-- Avisos: a agência sabe que entrou pedido; o cliente sabe que a imagem ficou pronta.
create or replace function public._creation_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'fila' then
    perform public._notify(new.client_id, 'agency', 'imageframe',
      case when new.revision > 0 then 'Revisão ' || new.revision || ' pedida no ImageFrame' else 'Novo pedido no ImageFrame' end,
      left(new.prompt, 300), '/imageframe', null);
  elsif tg_op = 'UPDATE' and new.status = 'pronta' and old.status is distinct from 'pronta' then
    perform public._notify(new.client_id, 'client', 'imageframe',
      case when new.revision > 0 then 'Sua revisão ficou pronta' else 'Sua imagem ficou pronta' end,
      left(new.prompt, 300), '/imageframe', null);
  end if;
  return new;
end;
$$;

drop trigger if exists creations_notify on public.creations;
create trigger creations_notify after insert or update of status on public.creations
  for each row execute function public._creation_notify();

revoke execute on function public._creation_before_insert() from public, anon, authenticated;
revoke execute on function public._creation_notify() from public, anon, authenticated;
