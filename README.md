# Listinha

Caderno de ideias e memórias em listinhas privadas: do casal, da família, dos amigos ou de uma pessoa só. Site estático (PWA), sem etapa de montagem, com contas, dados e fotos no Supabase.

- `index.html`, `sw.js`, `manifest.webmanifest`: o endereço de sempre, que só leva para `grupos/`. A Listinha antiga, com senha compartilhada, está no histórico até o commit b909ff2
- `grupos/index.html`: versão em grupos, com ideias, sorteio, memórias, mapa e retrospectiva de uma listinha
- `grupos/js/grupos.js`: contas, perfil, hub, integrantes, papéis e convites
- `grupos/js/vitrine.js`: a tela inicial, com as listinhas como caderninhos que passam de lado, a ordem de cada pessoa e a capa
- `grupos/js/movimento.js`: os movimentos, as folhas que sobem e o botão de mais. Respeita quem pede menos movimento no aparelho
- `grupos/js/desenhos.js`, `grupos/js/estilo.css`, `grupos/fonte/`: ícones, logo, cores e a letra da Listinha
- `grupos/js/memorias.js`: corações, memórias, relatos, comentários, memórias maiores, busca, cópia e cartão
- `grupos/config.js`: qual banco a versão em grupos usa.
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
npm run test:memorias    # votos, viagem com memórias dentro, relatos, cópia, busca, cartão e saída
npm run test:visual      # caderninhos, abas, botão de mais e fotos. TELA=1366x650 testa janela baixa
npm run test:convivencia # site atual e grupos no mesmo banco, entrada das memórias e volta
npm run test:migracao    # ida e volta da atualização sobre linhas antigas inventadas
```

## Convivência com a Listinha atual

1. A migração não altera nenhuma linha. O que existe hoje fica sem `listinha_id`, e só a conta do casal enxerga. Contas novas só veem as próprias listinhas. Aplicar a migração **antes** de publicar.
2. A versão em grupos fica em `/listinha/grupos/`. Desde 27/12/2026 o endereço principal leva para ela.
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

## Regras do visual

- A ordem das listinhas é de cada pessoa e fica na conta dela (dados do usuário), sem tabela nova.
- A capa é uma foto, escolhida por quem criou a listinha entre as memórias ou no celular. As cores são as quatro que o banco aceita.

## Regras das Fases 2 e 3

- Voto de 1 a 3 corações por pessoa. A média conta só quem votou e ainda participa. Os corações de antes aparecem apagados até o primeiro voto.
- Cada voto pode ser sem nome, por escolha de quem vota. O servidor não devolve o autor desse voto a ninguém, nem a administradores.
- Um relato por pessoa em cada memória, e só o autor edita. O texto que já existia aparece como primeiro relato, de quem guardou a memória. Sem autoria registrada, um administrador cuida dele.
- Comentário: só o autor edita (pela API, ainda sem tela), e o autor ou um administrador apaga.
- "Quem estava" aceita integrantes e nomes de fora. Marcar alguém não dá acesso a nada.
- Memória maior tem um nível só. Qualquer integrante cria, edita e põe memórias dentro. Desfaz quem criou ou um administrador, e as memórias de dentro continuam.
- Memória com foto, relato ou comentário de outra pessoa só um administrador apaga inteira.
- Cópia para outra listinha: vai o que é seu, o de quem também está no destino e o de quem liberou em Ajustes. O resto fica de fora. As fotos são duplicadas, então uma cópia não depende da outra, e a origem não aparece.
- Ao sair dá para guardar uma cópia só de leitura do que se via. Foto apagada no original some dela. Quem é removido por um administrador não ganha cópia.
- Cartão para o Instagram é desenhado no celular e só sai de lá se a pessoa mandar.
- Para desfazer: `supabase/voltar/20261228000000_memorias.sql`, antes de `private.return_legacy` ou da volta da Fase 1.

Ficam para depois: foto de capa em ideia, copiar uma memória maior inteira, IA, notificações, "nesse dia" e widgets (Fase 4), cobrança (Fase 5), entrar com Google ou Apple.
