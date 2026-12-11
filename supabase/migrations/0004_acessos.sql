-- Acessos por usuário e senha, gerenciados só pela agência, sem chave secreta no site.
-- O login é "usuario@theframe.invalid" por dentro (.invalid nunca recebe e-mail).
-- Quem pode chamar: agência logada, ou o SQL Editor do Supabase (para criar o primeiro admin).

create extension if not exists pgcrypto with schema extensions;

/** true no SQL Editor/terminal do banco; false em chamadas vindas do site (API). */
create or replace function public._is_console() returns boolean
language sql stable set search_path = '' as $$
  select session_user not in ('authenticator', 'anon', 'authenticated');
$$;

create or replace function public._require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public._is_console() or public.is_agency()) then
    raise exception 'Sem permissão' using errcode = '42501';
  end if;
end;
$$;

create or replace function public._check_password(p text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p is null or length(p) < 8 then raise exception 'A senha precisa ter pelo menos 8 caracteres.'; end if;
  if length(p) > 72 then raise exception 'Senha longa demais (máximo 72).'; end if;
end;
$$;

-- Lista de acessos com situação (bloqueado, último login).
create or replace function public.access_list()
returns table (id uuid, name text, email text, role text, client_id text, title text, color text, blocked boolean, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_admin();
  return query
    select p.id, p.name, p.email, p.role, p.client_id, p.title, p.color,
           coalesce(u.banned_until > now(), false), u.last_sign_in_at
      from public.profiles p
      left join auth.users u on u.id = p.id
     order by p.created_at;
end;
$$;

-- Cria um acesso (usuário + senha) já confirmado.
create or replace function public.access_create(
  p_username text, p_password text, p_name text, p_role text, p_client text default null, p_title text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user text := lower(btrim(coalesce(p_username, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_email text;
  v_id uuid := gen_random_uuid();
begin
  perform public._require_admin();
  if v_user !~ '^[a-z0-9._-]{3,32}$' then
    raise exception 'Usuário: de 3 a 32 letras minúsculas, números, ponto, hífen ou _ (sem espaço).';
  end if;
  perform public._check_password(p_password);
  if length(v_name) < 2 or length(v_name) > 80 then raise exception 'Informe o nome da pessoa (até 80 letras).'; end if;
  if p_role not in ('agency', 'client') then raise exception 'Tipo de acesso inválido.'; end if;
  if p_role = 'client' and not exists (select 1 from public.clients where id = p_client) then
    raise exception 'Escolha o cliente.';
  end if;
  if length(coalesce(p_title, '')) > 80 then raise exception 'Cargo muito longo.'; end if;

  v_email := v_user || '@theframe.invalid';
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'Esse usuário já existe. Escolha outro.';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', jsonb_build_object('name', v_name), now(), now(),
    '', '', '', ''
  );
  insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id::text, v_id,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', null, now(), now());

  insert into public.profiles (id, name, email, role, client_id, title, color)
  values (v_id, v_name, v_email, p_role, case when p_role = 'client' then p_client end,
          nullif(btrim(coalesce(p_title, '')), ''), case when p_role = 'agency' then '#0a0a0a' else '#9a7432' end);
  return v_id;
end;
$$;

-- Troca a senha; a pessoa precisa entrar de novo em todos os aparelhos.
create or replace function public.access_set_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  perform public._check_password(p_password);
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'Acesso não encontrado.'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_id;
  if p_id is distinct from auth.uid() then
    delete from auth.sessions where user_id = p_id;
  end if;
end;
$$;

-- Bloqueia (corta as sessões na hora) ou libera um acesso.
create or replace function public.access_block(p_id uuid, p_block boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  if p_id = auth.uid() then raise exception 'Você não pode bloquear o próprio acesso.'; end if;
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'Acesso não encontrado.'; end if;
  update auth.users
     set banned_until = case when p_block then now() + interval '100 years' else null end, updated_at = now()
   where id = p_id;
  if p_block then delete from auth.sessions where user_id = p_id; end if;
end;
$$;

-- Só quem está logado chama pelo site; dentro das funções, só a agência passa.
revoke execute on function public._is_console(), public._require_admin(), public._check_password(text) from public, anon, authenticated;
revoke execute on function public.access_list(), public.access_create(text, text, text, text, text, text),
  public.access_set_password(uuid, text), public.access_block(uuid, boolean) from public, anon;
grant execute on function public.access_list(), public.access_create(text, text, text, text, text, text),
  public.access_set_password(uuid, text), public.access_block(uuid, boolean) to authenticated;
