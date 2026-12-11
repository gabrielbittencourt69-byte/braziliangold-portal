-- Ver a senha atual: a senha de login fica só como hash (não dá para ler de volta).
-- Por isso, toda senha definida pela agência também é guardada criptografada no Supabase Vault,
-- e só a agência consegue ler. Clientes não trocam a própria senha, então a cópia é sempre a atual.

create or replace function public._remember_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := 'theframe_pwd_' || p_id::text;
  v_sid uuid;
begin
  select id into v_sid from vault.secrets where name = v_name;
  if v_sid is null then
    perform vault.create_secret(p_password, v_name, 'Senha de acesso definida pela agência');
  else
    perform vault.update_secret(v_sid, p_password);
  end if;
end;
$$;

create or replace function public.access_get_password(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v text;
begin
  perform public._require_admin();
  select decrypted_secret into v from vault.decrypted_secrets where name = 'theframe_pwd_' || p_id::text;
  return v;
end;
$$;

-- access_create e access_set_password passam a guardar a senha no cofre.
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
  perform public._remember_password(v_id, p_password);
  return v_id;
end;
$$;

create or replace function public.access_set_password(p_id uuid, p_password text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  perform public._check_password(p_password);
  if not exists (select 1 from public.profiles where id = p_id) then raise exception 'Acesso não encontrado.'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
   where id = p_id;
  perform public._remember_password(p_id, p_password);
  if p_id is distinct from auth.uid() then
    delete from auth.sessions where user_id = p_id;
  end if;
end;
$$;

-- Remover cliente também apaga as senhas guardadas das pessoas dele.
create or replace function public.client_delete(p_client text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.clients where id = p_client) then
    raise exception 'Cliente não encontrado.';
  end if;
  delete from vault.secrets
   where name in (select 'theframe_pwd_' || id::text from public.profiles where role = 'client' and client_id = p_client);
  delete from auth.users
   where id in (select id from public.profiles where role = 'client' and client_id = p_client);
  delete from public.clients where id = p_client;
end;
$$;

revoke execute on function public._remember_password(uuid, text) from public, anon, authenticated;
revoke execute on function public.access_get_password(uuid) from public, anon;
grant execute on function public.access_get_password(uuid) to authenticated;
