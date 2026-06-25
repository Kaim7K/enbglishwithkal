# Login profissional — English With Kal

## O que mudou

- O login não usa mais usuário fixo, dono, `englishwithkal`, `ADMIN_LOGIN`, `LEGACY_ADMIN_LOGINS` ou `fixedOwner`.
- A autenticação real fica no MySQL, na tabela `ewk_users`.
- Senhas não ficam mais dentro do `state_json` nem dentro dos professores.
- As senhas são gravadas com `password_hash()` do PHP.
- O front usa `sessionStorage` apenas para refletir a sessão visual; a sessão real é PHP, via cookie HTTP-only.

## Tabelas usadas

- `ewk_app_state`: estado principal do sistema.
- `ewk_users`: usuários de acesso.
- `ewk_audit_log`: eventos básicos de auditoria.

## Criar o primeiro admin

1. Envie o projeto para o servidor.
2. Configure `app/config.php`.
3. Importe `database/schema.sql` no phpMyAdmin.
4. Acesse:

```txt
https://SEU-DOMINIO/setup-admin.php
```

5. Crie o admin inicial.
6. Teste o login.
7. Apague o arquivo:

```txt
htdocs/public/setup-admin.php
```

## Criar acesso para professores

Na tela de Professores:

1. Cadastre ou edite um professor.
2. Preencha `Login`.
3. Preencha `Senha` somente quando quiser criar/trocar o acesso.
4. Escolha `Cargo / acesso`: `Professor` ou `Admin`.
5. Salve.

O sistema salva os dados do professor no estado principal e cria/atualiza o usuário seguro em `ewk_users`.

## Observação

Se um professor for salvo sem senha e ainda não existir usuário vinculado, o sistema avisará que o usuário de acesso não foi criado. Nesse caso, edite o professor novamente e informe uma senha.
