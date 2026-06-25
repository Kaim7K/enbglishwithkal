# Alterações profissionais aplicadas

## Cadastro de professores
- Login gerado automaticamente a partir do nome, sem espaços, acentos ou separadores.
- Botão para gerar senha aleatória no cadastro.
- Campo País do professor adicionado ao estado do sistema.
- Acesso do professor continua salvo com `password_hash()` na tabela `ewk_users`.

## Permissões
- Login fixo, dono e compatibilidades legadas removidos dos scripts ativos.
- Professor vê apenas Dashboard, Aulas e Disponibilidade.
- Dashboard do professor não exibe valores financeiros.
- Administrador pode acessar aulas de outros professores pelo seletor.

## Aulas
- Adicionado status `Presença`.
- A planilha de aulas seleciona o professor vinculado ao usuário logado quando houver vínculo.
- Admins podem trocar o professor no seletor.

## Disponibilidade
- Professor pode editar apenas a própria disponibilidade.
- Admin pode ver, comparar e editar disponibilidade de todos.

## Performance e conflitos
- Salvamento do estado passou a ser assíncrono/debounced para reduzir travamentos.
- Sincronização automática reduzida para 15 segundos.
- Scripts antigos de correção sobreposta foram neutralizados e consolidados em `professional-system.js`.
