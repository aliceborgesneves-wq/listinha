# Listinha

Caderno de ideias e memórias em listinhas privadas: do casal, da família, dos amigos ou de uma pessoa só. Site estático (PWA), sem etapa de montagem, com contas, dados e fotos no Supabase.

- `index.html`, `sw.js`, `manifest.webmanifest`: a Listinha atual do casal, com senha compartilhada. Não muda nesta etapa
- `grupos/index.html`: versão em grupos, com visual Planner, ideias, sorteio, memórias, mapa e retrospectiva de uma listinha
- `grupos/js`: contas, perfil, hub, integrantes, papéis e convites
- `grupos/config.js`: qual banco a versão em grupos usa. É o mesmo da Listinha atual
- `supabase/migrations`: tabelas, regras de acesso e funções. `supabase/voltar`: como desfazer
- `icons/`, `vendor/`: ícones e bibliotecas, usados pelas duas

A chave do Supabase no site é a publicável. Quem protege os dados são as regras do banco, por listinha, papel e início do histórico.

## Rodar e testar no computador

Precisa de Node, Docker e `psql`.

```
npm install
npm run banco            # banco local, com dados inventados
npm run site             # http://127.0.0.1:3000/grupos/ (e-mails caem em http://127.0.0.1:54324)
npm run test:permissoes  # tenta furar as regras chamando o servidor direto
npm run test:telas       # roteiro da Alice e do Lucas em telas de celular
npm run test:convivencia # site atual e grupos no mesmo banco, entrada das memórias e volta
npm run test:site-atual # a página atual, sem mudanças, sobre o banco atualizado
npm run test:migracao    # ida e volta da atualização sobre linhas antigas inventadas
```

## Convivência com a Listinha atual

1. A migração não altera nenhuma linha. O que existe hoje fica sem `listinha_id`, e só a conta do casal enxerga. Contas novas só veem as próprias listinhas. Aplicar a migração **antes** de publicar.
2. A versão em grupos fica em `/listinha/grupos/`, para teste com conteúdo inventado.
3. Com a aprovação dos dois, `private.adopt_legacy(alice, lucas, nome)` leva tudo para a listinha deles, e o endereço principal passa a abrir a versão nova.
4. `private.return_legacy(listinha, alice, lucas)` desfaz o passo 3, levando de volta também o que entrou depois.

O envio de e-mail gratuito do Supabase só entrega para a equipe do projeto. No teste, a confirmação de e-mail fica desligada e a recuperação de senha por e-mail não funciona. Antes de convidar amigos é preciso ligar um serviço de envio.

## Regras da Fase 1

- Link de convite vale 7 dias, serve para várias pessoas, pode ser cancelado e só aparece uma vez. No banco fica embaralhado.
- Convite por @ exige o @ completo e o aceite da pessoa.
- Antes de aceitar aparecem nome, cor, quem convidou e a foto dessa pessoa. A capa só com autorização de um administrador.
- "Só daqui pra frente" vale pela data em que algo foi guardado, não pela data do acontecimento. Foto nova em memória antiga continua escondida. Nomes de categorias aparecem para todos.
- Administrador vê todo o histórico. Quem é promovido passa a ver também.
- Sempre sobra um administrador. Se a conta do último for apagada, o integrante mais antigo assume.
- Quem foi removido não volta por um link antigo. Convites de quem deixa de administrar são cancelados.
- Todos os integrantes editam ideias e memórias. Apagar: quem criou ou um administrador. Memória com foto de outra pessoa, só administrador.
- Listinha excluída pode ser recuperada por 30 dias. O apagamento definitivo depois disso ainda não é automático.
- Endereços de foto valem 1 hora. Só fotos, sem vídeo.

Ficam para depois: votos por pessoa, relatos, comentários, participantes e migração das memórias do casal (Fase 2), cópia ao sair (Fase 3), cobrança (Fase 5), entrar com Google ou Apple.
