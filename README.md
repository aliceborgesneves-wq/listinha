# Listinha

Caderno de ideias e memórias em listinhas privadas: do casal, da família, dos amigos ou de uma pessoa só. Site estático (PWA), sem etapa de montagem, com contas, dados e fotos no Supabase.

- `index.html`: visual Planner, ideias, sorteio, memórias, mapa e retrospectiva de uma listinha
- `js/grupos.js` e `js/grupos.css`: contas, perfil, hub, integrantes, papéis e convites
- `config.js`: qual banco o site usa. **Vazio nesta versão**, então publicar este branch tira a Listinha do ar até existir um banco pronto
- `supabase/migrations`: tabelas, regras de acesso e funções. `supabase/voltar`: como desfazer
- `sw.js`, `manifest.webmanifest`, `icons/`, `vendor/`: instalação no celular e bibliotecas

A chave do Supabase no site é a publicável. Quem protege os dados são as regras do banco, por listinha, papel e início do histórico.

## Rodar e testar no computador

Precisa de Node, Docker e `psql`.

```
npm install
npm run banco            # banco local, com dados inventados
npm run site             # http://127.0.0.1:3000 (e-mails caem em http://127.0.0.1:54324)
npm run test:permissoes  # tenta furar as regras chamando o servidor direto
npm run test:telas       # roteiro da Alice e do Lucas em telas de celular
npm run test:migracao    # ida e volta da atualização sobre linhas antigas inventadas
```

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
