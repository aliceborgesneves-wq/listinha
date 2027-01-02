# Listinha

Caderno de ideias e memórias em listinhas privadas: do casal, da família, dos amigos ou de uma pessoa só. Site estático (PWA), sem etapa de montagem, com contas, dados e fotos no Supabase.

- `index.html`, `sw.js`, `manifest.webmanifest`: o endereço de sempre, que só leva para `grupos/`. A Listinha antiga, com senha compartilhada, está no histórico até o commit b909ff2
- `grupos/index.html`: versão em grupos, com visual Planner, ideias, sorteio, memórias, mapa e retrospectiva de uma listinha
- `grupos/js/grupos.js`: contas, perfil, hub, integrantes, papéis e convites
- `grupos/js/memorias.js`: corações, memórias, comentários, curtidas, memórias maiores, busca, cópia e compartilhar
- `grupos/js/capas.js`: as capas de cada lugar do Compartilhar (Stories, Post do Instagram, WhatsApp e TikTok), desenhadas num canvas
- `m/`: página de quem recebe uma memória pelo WhatsApp, só para ver e sem conta
- `supabase/functions/memoria`: abre o link pelo código. É o único caminho de quem não tem conta até uma foto
- `cloudflare/worker.js`: entrega `m/` com a capa no cartão do WhatsApp. O endereço dele vai em `link`, no `grupos/config.js`; vazio, o link funciona, mas o cartão mostra só o ícone
- `grupos/js/mapa.js`: a aba Mapa, com fotos e cartões. A biblioteca e o primeiro pedaço do fundo são adiantados com a lista na tela (`aquece`). O fundo de abertura fica guardado no aparelho como imagem, sem as fotos, e cobre a espera de quem toca rápido (`cobre`); com a pessoa parada na lista, o mapa inteiro é montado por trás dela (`prepara`), menos para quem economiza dados. O fundo é desenhado pelo MapLibre com dados do OpenFreeMap (`tiles.openfreemap.org`), gratuito, sem conta e sem garantia de funcionamento. Aparelho sem WebGL 2 fica no mapa simples, com o Leaflet, em `index.html`
- `grupos/js/fotos.js`: fotos guardadas no aparelho, por listinha. Some ao sair da conta, ao sair da listinha e quando a foto é apagada
- `grupos/js/treino.js`, `treino.css` e `grupos/treino/`: o tutorial da primeira vez. É o próprio app numa moldura (`?treino`), com banco de exemplo só na memória. Abre sozinho para conta nova (`tutorial` nos dados da conta: `ver` ou `visto`) e fica em Meu perfil. Mudou uma tela que aparece nele, rode `test:tutorial`
- `grupos/js/avisos.js`: o sininho, ligar a notificação no celular, escolher o que chega e abrir o lugar certo quando a pessoa toca (`#ir/...`)
- `supabase/functions/avisos`: manda as notificações, cifradas, para Google, Apple, Mozilla e Microsoft
- `grupos/js/escuro.css`: o modo escuro. A escolha (Claro, Escuro ou Igual ao celular) fica em Meu perfil, vale só no aparelho e começa em Claro. Cor nova no `estilo.css` ou no `treino.css` pede a versão escura aqui; as do mapa ficam em `mapa.js`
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
npm run test:memorias    # votos, viagem com memórias dentro, comentários, curtidas, cópia, busca, compartilhar e saída
npm run test:ordem       # ordem das fotos com o dedo, capa em destaque e capas sem faixa
npm run test:abrir       # abrir e fechar memória quadro a quadro, sem a foto sumir nem pular
npm run test:rapidez      # rede lenta: memórias, mosaico e retrospectiva na hora, e a setinha direto para o início
npm run test:retro        # aba Retrô: ano cheio, ano com uma memória, celular e iPad
npm run test:link         # link do WhatsApp: criar, abrir sem conta, tentar furar e desligar
npm run test:ideias      # lista de ideias: a escolha em Ideia, criar vazia ou com ideias que já existem, entrar, categorias, desfazer, regras do banco, celular e iPad
npm run test:mapa        # mapa: cartões com o dedo, abrir e fechar tocando, fotos que se juntam e o V, dado novo, ideias, celular e iPad
npm run test:pilha       # mapa simples, sem WebGL 2: memórias do mesmo lugar numa bolinha só, com a lista
npm run test:capa         # capa da retrospectiva: com foto, sem foto, nome comprido, celular e iPad
npm run test:tutorial    # tutorial: conta nova, convite, pular, rever e nada no banco
npm run test:escuro      # modo escuro: escolher, reabrir sem piscar claro, seguir o celular e contraste das telas
npm run test:favoritos   # endereços favoritos: guardar, usar em ideia e memória, tirar, desfazer e regras do banco
npm run test:regua       # aba Memórias: régua dos meses, ano, cartões, modo escuro, celular e iPad
npm run test:folhas      # cartão da memória maior: passar as memórias sozinho, com o dedo, o mouse e as miniaturas
npm run test:busca       # procurar sem corte e do tamanho do que mostra, folhas do topo subindo de baixo, tela de trás parada e topo do iPhone sem piscar
npm run test:enquadrar   # capa enquadrada igual em todas as telas: cartão, memória maior, miniaturas, Retrô e retrospectiva
npm run test:selecao     # segurar não marca texto de azul; escrever e copiar seguem funcionando
npm run test:avisos      # avisos: quem recebe, textos, datas, envio cifrado, sininho e o toque na notificação
npm run test:convivencia # site atual e grupos no mesmo banco, entrada das memórias e volta
npm run test:migracao    # ida e volta da atualização sobre linhas antigas inventadas
```

## Convivência com a Listinha atual

1. A migração não altera nenhuma linha. O que existe hoje fica sem `listinha_id`, e só a conta do casal enxerga. Contas novas só veem as próprias listinhas. Aplicar a migração **antes** de publicar.
2. A versão em grupos fica em `/listinha/grupos/`. Desde 27/12/2026 o endereço principal leva para ela.
3. Com a aprovação dos dois, `private.adopt_legacy(alice, lucas, nome)` leva tudo para a listinha deles, e o endereço principal passa a abrir a versão nova.
4. `private.return_legacy(listinha, alice, lucas)` desfaz o passo 3, levando de volta também o que entrou depois.

O envio de e-mail gratuito do Supabase só entrega para a equipe do projeto. No teste, a confirmação de e-mail fica desligada e a recuperação de senha por e-mail não funciona. Antes de convidar amigos é preciso ligar um serviço de envio.

## Link do WhatsApp

- Mostra só título, data, lugar (se ligado), nome de quem mandou e as fotos escolhidas na hora. Foto apagada sai; foto nova não entra.
- Qualquer integrante que vê a memória pode criar. Desliga quem criou ou um administrador. Para de abrir se quem criou sair da listinha.
- Para publicar, nesta ordem: migração `20261230000000_links.sql`, função `memoria` (com `verify_jwt` desligado, porque quem abre não tem conta), Worker, endereço do Worker em `grupos/config.js` e só então o site.
- O Worker está no ar como `memoria`, na conta Cloudflare da Alice: `https://memoria.listinha-app.workers.dev`. Mudou `cloudflare/worker.js`, precisa subir de novo; não sai sozinho com o site.

## Avisos

- Quem cria cada aviso é o banco, com o texto pronto (`private.tell` para o que alguém faz, `private.dated` para datas). O sininho e o celular dizem a mesma coisa. O texto do comentário nunca vai no aviso.
- Quem fez não recebe. Quem só vê "daqui pra frente" não recebe do que não enxerga. Apagou a ideia ou a memória, o aviso some.
- Todo aviso sai para o celular em até um minuto, mesmo que a pessoa já tenha lido no sininho. Várias ideias ou memórias da mesma pessoa no mesmo minuto viram um aviso só.
- De noite também chega na hora, e quem cuida do som é o modo Sono do celular. Para o silêncio das 23h às 8h (Brasília), com entrega às 8h do que não foi lido: `update private.push_config set quieto = true`.
- Em Avisos no celular há um botão de teste (`test_push`), que manda só para os aparelhos de quem tocou.
- Datas saem a partir das 10h: véspera, aniversários (sem o ano; 29/2 cai no 28) e retrospectivas. A do mês sai no último dia dele e a do ano em 31/12, às 18h; nesse dia a de dezembro sai às 10h.
- Quem some recebe um lembrete aos 3, 7, 14 e 30 dias, e depois mais nenhum.
- No iPhone só funciona com a Listinha na tela de início (iOS 16.4 ou mais novo), e a pergunta tem que vir de um toque.
- Para publicar, nesta ordem: migração `20270103000000_avisos.sql`; função `avisos` (com `verify_jwt` desligado); `update private.push_config set url = '<endereço da função>'`; uma chamada à função, que cria as chaves e guarda em `private.push_config`; a chave `publica` de lá em `push`, no `grupos/config.js`; e só então o site. A privada não sai do banco. Sem `push`, o app mostra só o sininho.
- Para calar tudo sem desfazer nada: `update private.push_config set url = null`. Para desfazer: `supabase/voltar/20270103000000_avisos.sql`.

## Regras da Fase 1

- Link de convite vale 7 dias, serve para várias pessoas, pode ser cancelado e só aparece uma vez. No banco fica embaralhado.
- Convite por @ exige o @ completo e o aceite da pessoa.
- Antes de aceitar aparecem nome, cor, quem convidou e a foto dessa pessoa. A capa só com autorização de um administrador.
- "Só daqui pra frente" vale pela data em que algo foi guardado, não pela data do acontecimento. Foto nova em memória antiga continua escondida. Nomes de categorias aparecem para todos.
- Administrador vê todo o histórico. Quem é promovido passa a ver também.
- Sempre sobra um administrador. Se a conta do último for apagada, o integrante mais antigo assume.
- Quem foi removido não volta por um link antigo. Convites de quem deixa de administrar são cancelados.
- Todos os integrantes editam ideias e memórias. Apagar: quem criou ou um administrador. Memória com foto de outra pessoa, só administrador.
- Excluir uma listinha é para sempre e só administrador exclui: em Ajustes ou segurando o caderninho no início (quem só participa vê "Sair da listinha"). As linhas saem do banco na hora (`delete_listinha_forever`). Os arquivos entram em `private.trash` e o aparelho de quem excluiu apaga em seguida; se parar no meio, continua na próxima abertura (`limpaLixo`). Quem estava recebe um aviso no início (`goodbyes`). Desfaz com `supabase/voltar/20270102000000_excluir_de_vez.sql`, que não traz nada de volta.
- Endereços de foto valem 1 hora. Só fotos, sem vídeo.

## Regras das Fases 2 e 3

- Voto de 1 a 3 corações por pessoa. A média conta só quem votou e ainda participa. Os corações de antes aparecem apagados até o primeiro voto.
- Cada voto pode ser sem nome, por escolha de quem vota. O servidor não devolve o autor desse voto a ninguém, nem a administradores.
- Tudo que se escreve na memória é comentário: só o autor edita, e o autor ou um administrador apaga. Os relatos de antes (`memory_notes`) e o texto que já vinha na memória aparecem na mesma conversa, por data. O texto sem autoria registrada fica com um administrador.
- Curtida em foto e em comentário: dois toques, que nunca abrem a foto. No comentário também dá para segurar e abrir o balãozinho com o coração. Dois toques nunca tiram: isso é no coração que fica, ou no balãozinho. Uma por pessoa, todo mundo que vê a memória vê quem curtiu, e cada um só tira a própria. Não vai junto na cópia para outra listinha nem na cópia guardada ao sair.
- A foto da capa é sempre a primeira da memória. Qualquer integrante muda a ordem segurando e arrastando a foto dentro da memória, e a que ficar em primeiro vira a capa. A ordem vale para todo mundo.
- Endereço favorito é da listinha inteira e aparece embaixo do campo Lugar, na ideia e na memória, com os mais usados primeiro. Só dá para favoritar lugar marcado no mapa. Qualquer integrante favorita; tira quem favoritou ou um administrador, e as ideias e memórias com aquele lugar não mudam. Migração `20270105000000_enderecos_favoritos.sql`; sem ela o site funciona, só não mostra os favoritos.
- "Quem estava" aceita integrantes e nomes de fora. Marcar alguém não dá acesso a nada.
- Ideia maior (no app, "lista de ideias": viagem, festa, casa ou outra coisa) é uma ideia com `is_list`; as de dentro apontam para ela em `parent_id`, um nível só. Na lista ela tem duas folhinhas no lugar do quadradinho, e tocar abre a página dela, com as categorias das ideias de dentro e as escolhidas em Ajustes (`list_cats`, sempre categorias da listinha). Ao criar, a pessoa dá o nome, marca as categorias e, se quiser, escolhe ideias soltas que já existem; a categoria de cada ideia escolhida entra junto. Segurar uma ideia e soltar em cima de uma lista também põe a ideia lá dentro, com Desfazer no aviso; passar direto só muda a ordem. Ela não conta como ideia, não entra no sorteio nem no retrô. Desfazer solta as ideias de dentro na lista; nenhuma é apagada.
- Para desfazer no banco: voltar o site e rodar `supabase/voltar/20261231000000_ideias_maiores.sql`.
- No mapa, memórias (ou ideias) do mesmo lugar viram uma bolinha só: a mais recente na frente, duas atrás em V e o número embaixo. Mesmo lugar é estar a até 40 m, ou ter o mesmo nome a até 300 m. Tocar abre o cartão da mais recente, e as outras vêm ao lado (no mapa simples, abre a lista).
- O mapa abre sem nenhum cartão. Tocar numa foto abre o cartão dela, tocar de novo abre a memória e tocar fora fecha. Passar o cartão troca na metade do caminho e leva o mapa até a foto; no mesmo lugar, a memória do cartão passa para a frente da bolinha. Nenhum endereço aparece embaixo das fotos. De longe os lugares se juntam; do zoom `CIDADE` (`mapa.js`) para perto cada um tem a sua foto, afastada só o bastante para não esconder a vizinha.
- Na aba Memórias, a régua de cima mostra só os meses que têm memória. O grifo dela e o dos nomes dos meses são da cor da listinha; no modo escuro, o dos meses é mais fechado. O ano aparece em cima do primeiro mês que ele tiver, que quase sempre é dezembro.
- Memória maior tem um nível só. Qualquer integrante cria, edita e põe memórias dentro. Desfaz quem criou ou um administrador, e as memórias de dentro continuam.
- Memória com foto ou comentário de outra pessoa só um administrador apaga inteira.
- Cópia para outra listinha: vai o que é seu, o de quem também está no destino e o de quem liberou em Ajustes. O resto fica de fora. As fotos são duplicadas, então uma cópia não depende da outra, e a origem não aparece.
- Ao sair dá para guardar uma cópia só de leitura do que se via. Foto apagada no original some dela. Quem é removido por um administrador não ganha cópia.
- Compartilhar monta uma imagem no celular, no tamanho de Stories, Post do Instagram, conversa do WhatsApp ou TikTok, com três ou quatro capas para cada um, e abre o menu de compartilhar do aparelho. Ela só sai de lá se a pessoa mandar.
- Cores: 12, em `CORES` (`grupos/js/grupos.js`), no `estilo.css` e na regra do banco. Cor nova entra primeiro no banco. Desfaz com `supabase/voltar/20261230230000_cores.sql`.
- Para desfazer: `supabase/voltar/20261229000000_curtidas.sql` (só as curtidas) e depois `supabase/voltar/20261228000000_memorias.sql`, antes de `private.return_legacy` ou da volta da Fase 1.

Ficam para depois: foto de capa em ideia, copiar uma memória maior inteira, IA, "nesse dia" e widgets (Fase 4), cobrança (Fase 5), entrar com Google ou Apple.
