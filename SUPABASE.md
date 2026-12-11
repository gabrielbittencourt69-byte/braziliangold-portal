# Ligar o portal ao Supabase

Sem configuração, o portal roda no **modo demonstração** (dados salvos só no navegador).
Com as variáveis do Supabase em `.env.local`, ele passa a usar login de verdade, banco
compartilhado entre agência e cliente, permissões no servidor (RLS), arquivos no Storage e
atualização em tempo real.

## 1. Criar o projeto

1. Crie um projeto em [supabase.com](https://supabase.com) (região São Paulo, se disponível).
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/migrations/0001_portal.sql` e clique em **Run**.
3. Opcional, para os lembretes automáticos de prazo: em **Database > Extensions**, ative `pg_cron`
   e rode `supabase/cron.sql` no SQL Editor.

## 2. Ajustar a autenticação

Em **Authentication**:

- **Sign In / Providers > Email**: desative **Allow new users to sign up**. Só a agência cria contas.
- **URL Configuration**: em **Site URL** coloque o endereço do portal (no computador,
  `http://localhost:3000`). Em **Redirect URLs** adicione `http://localhost:3000/auth/confirm`
  (e depois o endereço publicado, por exemplo `https://portal.suaagencia.com.br/auth/confirm`).
- **Emails > Magic Link**: troque o link do modelo por este, para o link funcionar mesmo se
  for aberto em outro aparelho (por exemplo, pedido no computador e aberto no celular):

  ```html
  <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Entrar no portal</a>
  ```

## 3. Variáveis de ambiente

Copie `.env.example` para `.env.local` e preencha com os dados de **Project Settings > API Keys**:

- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: usadas no navegador.
- `SUPABASE_SECRET_KEY`: só para o script de seed. Nunca coloque em código do navegador.

## 4. Dados de exemplo (opcional)

```powershell
npm run seed
```

Cria a Brazilian Gold, a Casa Oliva, os posts, produtos, molduras e as contas de exemplo.
As senhas geradas ficam em `supabase/.credenciais-demo.txt`.

## 5. Rodar

```powershell
npm run dev
```

Reinicie o servidor sempre que mudar o `.env.local`.

## Como as permissões funcionam

- **Agência** lê e altera tudo.
- **Cliente** só enxerga os dados do próprio cliente. Ele só grava materiais no catálogo,
  datas da marca e, pelas funções do banco, aprovações, comentários, marca d'água e
  "marcar como lida". Cada pedido é validado no servidor, então mexer no navegador não
  dá acesso a mais nada.
- Arquivos ficam no bucket privado `media`, em pastas por cliente, e aparecem por links
  assinados que expiram.

## Criar contas de verdade

Por enquanto, pelo painel do Supabase:

1. **Authentication > Users > Add user** (marque "Auto Confirm User").
2. No **Table Editor**, tabela `profiles`, adicione uma linha com o `id` do usuário criado,
   `name`, `email`, `role` (`agency` ou `client`), e `client_id` (para clientes, por exemplo `cl-bg`).

Uma tela de convite de usuários dentro do portal fica para a próxima etapa.

## Ainda não ligado

- Envio real de e-mail e WhatsApp a cada aviso (hoje o aviso aparece no portal na hora; o
  e-mail do Supabase é usado só para o link de acesso).
- Publicação automática no Instagram (Fase 3).
