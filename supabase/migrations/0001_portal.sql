-- Portal de social media: tabelas, permissões (RLS), funções e storage.
-- Rode este arquivo inteiro no SQL Editor do Supabase (ou com `supabase db push`).
--
-- Modelo de permissão:
--   agência  -> lê e escreve tudo.
--   cliente  -> lê só os dados do próprio cliente. Escreve apenas:
--               catálogo (próprios envios), datas da marca, e pelas funções
--               decide / add_comment / set_watermark / mark_read / notify_side,
--               que validam cada pedido no servidor.

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.clients (
  id text primary key,
  name text not null,
  handle text not null default '',
  subdomain text not null default '',
  domain text,
  brand_color text not null default '#0071e3',
  logo_text text not null default '',
  logo_url text,
  logo_dark_url text,
  accent_color text,
  segment text not null default '',
  watermark jsonb not null default '{"enabled": false, "position": "bottom-right", "opacity": 0.5}',
  scope jsonb not null default '{"feed": 0, "stories": 0, "reels": 0}',
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null,
  role text not null check (role in ('agency', 'client')),
  client_id text references public.clients (id),
  title text,
  color text not null default '#0071e3',
  created_at timestamptz not null default now(),
  constraint client_users_have_client check (role = 'agency' or client_id is not null)
);

create table public.campaigns (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  name text not null,
  color text not null default '#9a7432'
);

create table public.posts (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  title text not null,
  network text not null check (network in ('instagram', 'facebook', 'tiktok')),
  format text not null check (format in ('imagem', 'carrossel', 'reels', 'stories')),
  date timestamptz not null,
  status text not null check (status in ('ideia', 'producao', 'aguardando', 'ajuste', 'aprovado', 'agendado', 'publicado')),
  kanban_column text not null check (kanban_column in ('ideia', 'roteiro', 'design', 'revisao', 'aprovacao', 'agendado', 'publicado')),
  campaign_id text references public.campaigns (id) on delete set null,
  product_ids text[] not null default '{}',
  assignee_id uuid references public.profiles (id) on delete set null,
  deadline timestamptz,
  versions jsonb not null default '[]',
  art text not null default 'pendente' check (art in ('pendente', 'aprovado', 'ajuste')),
  caption text not null default 'pendente' check (caption in ('pendente', 'aprovado', 'ajuste')),
  comments jsonb not null default '[]',
  audit jsonb not null default '[]',
  reminded jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.special_dates (
  id text primary key,
  -- null = data comemorativa nacional, visível para todos.
  client_id text references public.clients (id) on delete cascade,
  date date not null,
  name text not null,
  kind text not null check (kind in ('comemorativa', 'marca'))
);

create table public.catalog_items (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  kind text not null check (kind in ('foto', 'video', 'link')),
  title text not null,
  description text not null default '',
  tags jsonb not null default '{"produto": [], "colecao": [], "campanha": []}',
  src text,
  url text,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  watermarked boolean not null default false
);

create table public.products (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  name text not null,
  sku text not null default '',
  collection text not null default '',
  material text not null default '',
  price numeric(12, 2) not null default 0,
  photos jsonb not null default '[]',
  store_url text not null default ''
);

create table public.frames (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  campaign_id text references public.campaigns (id) on delete set null,
  name text not null,
  format text not null check (format in ('feed', 'stories', 'quadrado')),
  src text not null
);

create table public.notifications (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  client_id text not null references public.clients (id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  post_id text,
  href text not null,
  created_at timestamptz not null default now(),
  read boolean not null default false,
  channels text[] not null default '{portal}'
);

create table public.notices (
  id text primary key,
  client_id text not null references public.clients (id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

create index on public.profiles (client_id);
create index on public.posts (client_id, date);
create index on public.campaigns (client_id);
create index on public.special_dates (client_id);
create index on public.catalog_items (client_id, created_at desc);
create index on public.products (client_id);
create index on public.frames (client_id);
create index on public.notifications (user_id, created_at desc);
create index on public.notifications (client_id, created_at desc);
create index on public.notices (client_id);

-- ---------------------------------------------------------------------------
-- Funções auxiliares de permissão (security definer para não recursar no RLS)
-- ---------------------------------------------------------------------------

create or replace function public.is_agency() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'agency');
$$;

create or replace function public.my_client() returns text
language sql stable security definer set search_path = '' as $$
  select client_id from public.profiles where id = auth.uid();
$$;

create or replace function public.can_see_client(c text) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_agency() or (c is not null and c = public.my_client());
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.clients enable row level security;
alter table public.profiles enable row level security;
alter table public.campaigns enable row level security;
alter table public.posts enable row level security;
alter table public.special_dates enable row level security;
alter table public.catalog_items enable row level security;
alter table public.products enable row level security;
alter table public.frames enable row level security;
alter table public.notifications enable row level security;
alter table public.notices enable row level security;

-- Agência: controle total em todas as tabelas.
create policy "agencia: tudo" on public.clients for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.profiles for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.campaigns for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.posts for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.special_dates for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.catalog_items for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.products for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.frames for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.notifications for all to authenticated using (public.is_agency()) with check (public.is_agency());
create policy "agencia: tudo" on public.notices for all to authenticated using (public.is_agency()) with check (public.is_agency());

-- Cliente: leitura restrita ao próprio cliente.
create policy "cliente: ler" on public.clients for select to authenticated using (id = public.my_client());
create policy "cliente: ler" on public.campaigns for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.posts for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.catalog_items for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.products for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.frames for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.notices for select to authenticated using (client_id = public.my_client());
create policy "cliente: ler" on public.special_dates for select to authenticated
  using (client_id is null or client_id = public.my_client());
create policy "cliente: ler" on public.notifications for select to authenticated using (user_id = auth.uid());
-- Vê o próprio perfil, a equipe da agência e as pessoas do mesmo cliente (nomes em comentários).
create policy "cliente: ler" on public.profiles for select to authenticated
  using (id = auth.uid() or role = 'agency' or client_id = public.my_client());

-- Cliente: escritas permitidas.
create policy "cliente: enviar material" on public.catalog_items for insert to authenticated
  with check (client_id = public.my_client() and created_by = auth.uid());
create policy "cliente: apagar o que enviou" on public.catalog_items for delete to authenticated
  using (client_id = public.my_client() and created_by = auth.uid());
create policy "cliente: criar data da marca" on public.special_dates for insert to authenticated
  with check (client_id = public.my_client() and kind = 'marca');
create policy "cliente: apagar data da marca" on public.special_dates for delete to authenticated
  using (client_id = public.my_client() and kind = 'marca');

-- ---------------------------------------------------------------------------
-- Notificações (criadas no servidor pelas funções abaixo)
-- ---------------------------------------------------------------------------

create or replace function public._notify(
  p_client text, p_to text, p_type text, p_title text, p_body text, p_href text, p_post text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (id, user_id, client_id, type, title, body, post_id, href, channels)
  select
    'n-' || replace(gen_random_uuid()::text, '-', ''),
    pr.id, p_client, p_type, p_title, p_body, p_post, p_href,
    case when p_to = 'client' then array['portal', 'email', 'whatsapp'] else array['portal', 'email'] end
  from public.profiles pr
  where (p_to = 'client' and pr.role = 'client' and pr.client_id = p_client)
     or (p_to = 'agency' and pr.role = 'agency');
end;
$$;
revoke execute on function public._notify(text, text, text, text, text, text, text) from public, anon, authenticated;

-- Aviso disparado pelo navegador. Clientes só podem avisar a agência sobre material novo no catálogo.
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
  if not public.is_agency() and (p_to <> 'agency' or p_type <> 'catalogo') then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_href !~ '^/[^/]' then
    raise exception 'Link inválido';
  end if;
  perform public._notify(p_client, p_to, p_type, left(p_title, 200), left(p_body, 1000), p_href, p_post);
end;
$$;

-- ---------------------------------------------------------------------------
-- Aprovação: decisão do cliente sobre arte ou legenda
-- ---------------------------------------------------------------------------

create or replace function public._clean_pin(p_pin jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when p_pin is null or jsonb_typeof(p_pin) <> 'object' then null
    else jsonb_build_object(
      'x', least(greatest((p_pin ->> 'x')::float8, 0), 1),
      'y', least(greatest((p_pin ->> 'y')::float8, 0), 1),
      'slide', greatest(coalesce((p_pin ->> 'slide')::int, 0), 0)
    )
  end;
$$;

create or replace function public.decide(
  p_post text, p_part text, p_decision text, p_comment text default null, p_pin jsonb default null, p_via text default 'portal'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles;
  p public.posts;
  v int;
  txt text := left(nullif(btrim(coalesce(p_comment, '')), ''), 2000);
  via text := case when p_via = 'link' then 'link' else 'portal' end;
  act text;
  part_label text := case when p_part = 'arte' then 'arte' else 'legenda' end;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Faça login' using errcode = '42501'; end if;

  select * into p from public.posts where id = p_post for update;
  if not found then raise exception 'Post não encontrado'; end if;
  if not (me.role = 'agency' or me.client_id = p.client_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_part not in ('arte', 'legenda') or p_decision not in ('aprovado', 'ajuste') then
    raise exception 'Parâmetros inválidos';
  end if;
  if p_decision = 'ajuste' and txt is null then
    raise exception 'Descreva o ajuste para a equipe.';
  end if;

  v := jsonb_array_length(p.versions);
  if p_part = 'arte' then p.art := p_decision; else p.caption := p_decision; end if;

  if txt is not null then
    p.comments := p.comments || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'id', 'c-' || replace(gen_random_uuid()::text, '-', ''),
      'userId', me.id, 'part', p_part, 'text', txt, 'version', v,
      'pin', public._clean_pin(p_pin), 'createdAt', now()
    )));
  end if;

  act := case
    when p_decision = 'aprovado' and p_part = 'arte' then 'aprovou_arte'
    when p_decision = 'aprovado' then 'aprovou_legenda'
    when p_part = 'arte' then 'ajuste_arte'
    else 'ajuste_legenda'
  end;
  p.audit := p.audit || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
    'id', 'a-' || replace(gen_random_uuid()::text, '-', ''),
    'userId', me.id, 'action', act, 'version', v, 'comment', txt, 'at', now(), 'via', via
  )));

  p.status := case
    when p.art = 'ajuste' or p.caption = 'ajuste' then 'ajuste'
    when p.art = 'aprovado' and p.caption = 'aprovado' then 'aprovado'
    else 'aguardando'
  end;
  if p.status = 'ajuste' then p.kanban_column := 'design'; end if;

  update public.posts
     set art = p.art, caption = p.caption, comments = p.comments, audit = p.audit,
         status = p.status, kanban_column = p.kanban_column, updated_at = now()
   where id = p.id;

  if p_decision = 'ajuste' then
    perform public._notify(p.client_id, 'agency', 'ajuste', 'Ajuste solicitado na ' || part_label,
      me.name || ' pediu ajuste em ' || p.title || ': “' || txt || '”', '/aprovacoes/' || p.id, p.id);
  elsif p.status = 'aprovado' then
    perform public._notify(p.client_id, 'agency', 'aprovado', 'Peça aprovada',
      me.name || ' aprovou arte e legenda de ' || p.title || '.', '/aprovacoes/' || p.id, p.id);
  end if;
end;
$$;

create or replace function public.add_comment(
  p_post text, p_part text, p_text text, p_pin jsonb default null, p_via text default 'portal'
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.profiles;
  p public.posts;
  v int;
  txt text := left(nullif(btrim(coalesce(p_text, '')), ''), 2000);
  via text := case when p_via = 'link' then 'link' else 'portal' end;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found then raise exception 'Faça login' using errcode = '42501'; end if;
  select * into p from public.posts where id = p_post for update;
  if not found then raise exception 'Post não encontrado'; end if;
  if not (me.role = 'agency' or me.client_id = p.client_id) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if p_part not in ('arte', 'legenda') then raise exception 'Parâmetros inválidos'; end if;
  if txt is null then raise exception 'Escreva um comentário.'; end if;

  v := jsonb_array_length(p.versions);
  update public.posts
     set comments = comments || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
           'id', 'c-' || replace(gen_random_uuid()::text, '-', ''),
           'userId', me.id, 'part', p_part, 'text', txt, 'version', v,
           'pin', public._clean_pin(p_pin), 'createdAt', now()))),
         audit = audit || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
           'id', 'a-' || replace(gen_random_uuid()::text, '-', ''),
           'userId', me.id, 'action', 'comentou', 'version', v, 'comment', txt, 'at', now(), 'via', via))),
         updated_at = now()
   where id = p.id;

  if me.role = 'client' then
    perform public._notify(p.client_id, 'agency', 'ajuste', 'Novo comentário em ' || p.title,
      me.name || ': “' || txt || '”', '/aprovacoes/' || p.id, p.id);
  else
    perform public._notify(p.client_id, 'client', 'ajuste', 'A equipe respondeu em ' || p.title,
      me.name || ': “' || txt || '”', '/aprovacoes/' || p.id, p.id);
  end if;
end;
$$;

-- Marca d'água do cliente (o cliente pode configurar a própria).
create or replace function public.set_watermark(p_client text, p_wm jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_see_client(p_client) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
  if coalesce(p_wm ->> 'position', '') not in ('top-left', 'top-right', 'bottom-left', 'bottom-right', 'center') then
    raise exception 'Posição inválida';
  end if;
  update public.clients
     set watermark = jsonb_build_object(
       'enabled', coalesce((p_wm ->> 'enabled')::boolean, false),
       'position', p_wm ->> 'position',
       'opacity', least(greatest(coalesce((p_wm ->> 'opacity')::float8, 0.5), 0.05), 1))
   where id = p_client;
end;
$$;

create or replace function public.mark_read(p_ids text[] default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications
     set read = true
   where user_id = auth.uid() and (p_ids is null or id = any (p_ids));
$$;

-- ---------------------------------------------------------------------------
-- Lembretes de prazo (agende com supabase/cron.sql)
-- ---------------------------------------------------------------------------

create or replace function public.run_deadline_reminders() returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.posts;
begin
  for p in
    select * from public.posts
     where status = 'aguardando' and deadline is not null
       and (
         (deadline < now() and coalesce((reminded ->> 'late')::boolean, false) = false)
         or (deadline >= now() and deadline < now() + interval '24 hours' and coalesce((reminded ->> 'soon')::boolean, false) = false)
       )
     for update skip locked
  loop
    if p.deadline < now() then
      perform public._notify(p.client_id, 'client', 'prazo_vencido', 'Prazo vencido: ' || p.title,
        'Este post pode atrasar. Aprove ou peça ajuste para manter a data.', '/aprovacoes/' || p.id, p.id);
      perform public._notify(p.client_id, 'agency', 'prazo_vencido', 'Prazo vencido: ' || p.title,
        'O cliente ainda não respondeu. O post pode atrasar.', '/aprovacoes/' || p.id, p.id);
      update public.posts set reminded = reminded || '{"soon": true, "late": true}' where id = p.id;
    else
      perform public._notify(p.client_id, 'client', 'prazo_proximo', 'Prazo próximo: ' || p.title,
        'Faltam menos de 24 horas para aprovar esta peça.', '/aprovacoes/' || p.id, p.id);
      update public.posts set reminded = reminded || '{"soon": true}' where id = p.id;
    end if;
  end loop;
end;
$$;
revoke execute on function public.run_deadline_reminders() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: fotos, vídeos e molduras. Caminho = <client_id>/<arquivo>
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 104857600)
on conflict (id) do nothing;

create policy "media: ler" on storage.objects for select to authenticated
  using (bucket_id = 'media' and public.can_see_client((storage.foldername(name))[1]));
create policy "media: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.can_see_client((storage.foldername(name))[1]));
create policy "media: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (public.is_agency() or owner_id = (select auth.uid()::text)));

-- ---------------------------------------------------------------------------
-- Tempo real: agência e cliente veem as mudanças um do outro na hora
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table
  public.clients, public.profiles, public.campaigns, public.posts, public.special_dates,
  public.catalog_items, public.products, public.frames, public.notifications, public.notices;
