# Refatoração aplicada

## O que saiu do arquivo único

- CSS inline movido para `public/assets/css/app.css`.
- Scripts inline movidos para `public/assets/js/` por responsabilidade.
- Camada `auth compatibility fix` removida por duplicar sessão antiga e criar comportamento sobreposto.
- `localStorage` removido da camada de autenticação segura. Dados principais permanecem no MySQL.
- `api.php` passou a ter controlador, repositório, serviço de autenticação e conexão PDO separados.

## Por que o estado ainda está em JSON no MySQL

A tela atual trabalha com um objeto de estado central (`state`) e centenas de funções dependem desse formato.
Normalizar todas as tabelas agora exigiria reescrever a camada de UI inteira. Para evitar reescrita desnecessária, a base mantém `ewk_app_state` como fonte única no MySQL, com estrutura preparada para evoluir por módulos.

## Próximo refactor recomendado

1. Trocar `XMLHttpRequest` síncrono por `fetch` assíncrono.
2. Mover boot do estado para depois da autenticação.
3. Separar estudantes, professores, aulas e planos em endpoints próprios quando a UI estiver pronta para CRUD granular.
