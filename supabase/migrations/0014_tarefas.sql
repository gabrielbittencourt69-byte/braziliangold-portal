-- Tarefas: roteiros que a agência deixa para o cliente gravar. O cliente marca quando fizer.
-- A aba só aparece para clientes que têm tarefas.

create table if not exists public.client_tasks (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  due date not null,
  publish date,
  -- Roteiro: mês, ocasião, falas, o que separar, texto na tela, link da bio.
  script jsonb not null default '{}',
  done_at timestamptz,
  done_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists client_tasks_client_idx on public.client_tasks (client_id, due);

alter table public.client_tasks enable row level security;

drop policy if exists "agencia: tudo" on public.client_tasks;
create policy "agencia: tudo" on public.client_tasks for all to authenticated
  using (public.is_agency()) with check (public.is_agency());

-- O cliente só lê. Marcar passa pela função abaixo, para ele não poder mudar o roteiro nem as datas.
drop policy if exists "cliente: ler" on public.client_tasks;
create policy "cliente: ler" on public.client_tasks for select to authenticated
  using (client_id = public.my_client());

revoke all on public.client_tasks from anon;
grant select, insert, update, delete on public.client_tasks to authenticated;

create or replace function public.task_check(p_id text, p_done boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t public.client_tasks;
begin
  select * into t from public.client_tasks where id = p_id for update;
  if not found or not coalesce(public.can_see_client(t.client_id), false) then
    raise exception 'Tarefa não encontrada.' using errcode = '42501';
  end if;
  if p_done is null or p_done = (t.done_at is not null) then
    return;
  end if;
  update public.client_tasks
     set done_at = case when p_done then now() end,
         done_by = case when p_done then auth.uid() end
   where id = p_id;
  if p_done and not public.is_agency() then
    perform public._notify(t.client_id, 'agency', 'tarefa', 'Vídeo gravado',
      coalesce((select name from public.profiles where id = auth.uid()), 'O cliente') || ' marcou como feito: ' || t.title || '.',
      '/tarefas', null);
  end if;
end;
$$;
revoke execute on function public.task_check(text, boolean) from public, anon;
grant execute on function public.task_check(text, boolean) to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.client_tasks;
exception when duplicate_object then null;
end $$;
