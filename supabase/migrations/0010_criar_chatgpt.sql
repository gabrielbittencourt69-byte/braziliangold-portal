-- Criar no modo gratuito: a imagem é gerada no ChatGPT da própria pessoa e trazida para o The Frame.
-- Agora o cliente salva direto a imagem que trouxe (sem passar pela API paga) e pode apagar as dele.

drop policy if exists "cliente: enviar criação" on public.creations;
create policy "cliente: enviar criação" on public.creations for insert to authenticated
  with check (client_id = public.my_client() and created_by = auth.uid() and src is not null);

drop policy if exists "cliente: apagar a própria criação" on public.creations;
create policy "cliente: apagar a própria criação" on public.creations for delete to authenticated
  using (client_id = public.my_client() and created_by = auth.uid());

-- As funções da geração paga (reserva e limite) deixam de ser usadas.
revoke execute on function public.creation_reserve(text, text, text, text, text, text) from authenticated;
revoke execute on function public.creation_attach(text, text) from authenticated;
revoke execute on function public.creation_cancel(text) from authenticated;
revoke execute on function public.creation_usage(text) from authenticated;
