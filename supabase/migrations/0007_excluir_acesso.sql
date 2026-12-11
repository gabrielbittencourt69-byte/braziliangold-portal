-- Excluir o acesso de uma pessoa: apaga o login, o perfil e a senha guardada no cofre.
-- Não deixa excluir a si mesmo nem o último acesso da agência.
create or replace function public.access_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
begin
  perform public._require_admin();
  if p_id = auth.uid() then raise exception 'Você não pode excluir o seu próprio acesso.'; end if;
  select role into v_role from public.profiles where id = p_id;
  if v_role is null then raise exception 'Acesso não encontrado.'; end if;
  if v_role = 'agency' and (select count(*) from public.profiles where role = 'agency') <= 1 then
    raise exception 'Este é o último acesso da agência.';
  end if;
  delete from vault.secrets where name = 'theframe_pwd_' || p_id::text;
  delete from auth.users where id = p_id;
  delete from public.profiles where id = p_id;
end;
$$;

revoke execute on function public.access_delete(uuid) from public, anon;
grant execute on function public.access_delete(uuid) to authenticated;
