-- Remover cliente: apaga o cliente, todo o conteúdo dele e as contas de login das pessoas do cliente.
-- Só a agência (ou o SQL Editor). Os arquivos enviados ao Storage ficam na pasta <id do cliente>/.

create or replace function public.client_delete(p_client text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public._require_admin();
  if not exists (select 1 from public.clients where id = p_client) then
    raise exception 'Cliente não encontrado.';
  end if;
  -- Contas das pessoas do cliente (o perfil e as notificações saem junto, em cascata).
  delete from auth.users
   where id in (select id from public.profiles where role = 'client' and client_id = p_client);
  -- Cliente e tudo ligado a ele (posts, campanhas, catálogo, produtos, molduras, avisos, pedidos, datas).
  delete from public.clients where id = p_client;
end;
$$;

revoke execute on function public.client_delete(text) from public, anon;
grant execute on function public.client_delete(text) to authenticated;
