# Investigação da Mesa

## Sobre como este módulo foi feito

> Sei que parte da comunidade não gosta de módulos produzidos com IA, então prefiro ser transparente: este foi desenvolvido com ajuda de IA. Não sou programador.
>
> Tudo começou quando um amigo me disse: “cara, ficou muito mais simples, é só fazer uma macro do que você quer”. Fiz a macro para a minha mesa, fui adaptando conforme a necessidade dos jogos e, no fim, ela virou um módulo. Uso nas minhas próprias sessões e resolvi compartilhar caso seja útil para mais alguém.
>
> Se encontrar bugs ou tiver sugestões, abra uma issue. Todo retorno é bem-vindo.

Painel de investigação para os jogadores do Foundry VTT. As mesmas pistas aparecem em três vistas: um **mural** de cortiça com fotos, alfinetes e fios, uma **linha do tempo** e um quadro em **colunas**. Cada jogador tem o seu painel e o grupo tem um painel compartilhado que todos editam ao mesmo tempo.

Testado no Foundry VTT e no sistema D&D 5e. Não depende de sistema: usa só diários nativos do Foundry.

## Instalação

No Foundry, em **Módulos complementares → Instalar módulo**, cole o link do manifesto:

```
https://github.com/Daphenius/investigacao-mesa/releases/latest/download/module.json
```

Requer Foundry VTT v14.

## Funcionalidades

![Mural](docs/mural.png)

- **Mural:** arraste as pistas, puxe um fio do alfinete de uma pista até outra e escreva no fio (botão direito no fio). Arraste o fundo para andar pelo mural e use Ctrl + rodinha para aproximar.
- **Linha do tempo:** as pistas com data ficam em ordem, dia a dia, com a hora e o marcador "hoje no jogo". As que ainda não têm data esperam na caixa "Sem data ainda"; arraste uma para a linha para dizer quando aconteceu.
- **Colunas:** Suspeitos, Locais, Evidências e Teorias já vêm prontas. Crie, renomeie, mude a cor e a ordem das colunas, e arraste as pistas de uma para outra. Cada cartão mostra com quais pistas ela está ligada.
- **Quem vê o caso:** ao criar um caso o Mestre escolhe **Todos os jogadores**, **Só o Mestre** (caso do Mestre, nenhum jogador vê) ou **Jogadores escolhidos**. Um selo colorido ao lado do nome do caso mostra isso o tempo todo: verde para todos, vermelho para só o Mestre e dourado com os nomes dos jogadores escolhidos. O Mestre clica no selo para mudar, e todos os painéis do caso acompanham.
- **Criar pista:** escolha o tipo pelos botões com ícone e veja na hora como a pista vai ficar no mural. Soltar um ator, item, cena ou página na janela preenche nome, imagem e tipo.
- **Painéis:** "Meu painel" é só seu (o Mestre também vê). "Painel do grupo" é de todos.
- **Enviar ao grupo:** no seu painel, cada teoria e pista tem um botão no canto para mandar ao painel do grupo; também dá para arrastar até a aba "Painel do grupo" ou usar o botão direito. Escolha **copiar** (fica nos dois, com um ✓ no seu) ou **mover** (sai do seu). O Mestre pode entregar uma pista direto no painel de um jogador.
- **Missões:** o Mestre cria um painel de missão dentro do caso (menu do caso, **Nova missão**) e coloca as pistas iniciais. Ele começa escondido; no topo do painel o Mestre escolhe **Escondida**, **Jogadores veem** ou **Jogadores editam**. Quando a missão é liberada, os jogadores recebem um aviso e podem copiar as pistas dela para o próprio painel ou o do grupo.
- **Arrastar do Foundry:** solte um Ator, Item, Cena ou página de diário na janela e ele vira pista com imagem e link para abrir.
- **Quem colocou:** a bolinha com a inicial e a cor do jogador mostra o autor de cada pista.
- **Bilhetes:** papéis amarelos para teorias e perguntas soltas.

![Quem vê o caso: selo na barra e escolha ao criar o caso](docs/acesso.png)

![Janela de criar pista](docs/criar-pista.png)

![Linha do tempo](docs/tempo.png)

![Colunas](docs/colunas.png)

![Missão liberada, vista pelo jogador](docs/missao.png)

## Como usar

1. Abra pela lupa nas ferramentas de token (barra da esquerda) ou pelo botão **Investigação da Mesa** na aba de Diários.
2. O Mestre cria um caso (botão de pasta na barra da janela) e escolhe quem vê. Cada jogador que vê o caso ganha o seu painel e o grupo ganha o painel compartilhado. Jogadores que entrarem depois ganham o painel deles sozinhos.
3. Crie pistas com **+ Pista** e **+ Bilhete**, ou soltando documentos na janela. Dois cliques numa pista editam; o botão direito mostra o resto (data, abrir no diário, copiar, apagar).

### Onde os dados ficam

Tudo é diário nativo, dentro da pasta **Investigação da Mesa** da aba de Diários:

- cada caso é uma pasta;
- cada painel é um diário (o do grupo tem dono "Todos", ou só os jogadores escolhidos, ou ninguém num caso do Mestre; o pessoal tem como dono só o jogador; o de missão começa sem dono e o Mestre libera);
- cada pista é uma página de texto do diário, então abre e se edita também pela ficha normal do diário.

Quem vê e quem edita cada painel são as permissões nativas do Foundry. O Mestre pode mudá-las pelo menu do caso (por exemplo, deixar o painel do grupo só para leitura). Mudar quem vê pelo selo refaz essas permissões para o caso todo.

### Datas

A linha do tempo usa o calendário do mundo. Se o Calendário da Mesa estiver ativo, os meses e os textos das datas vêm dele.

## API para macros

`game.modules.get("investigacao-mesa").api`:

- `abrir({ caso, painel, vista })` abre a janela (`vista`: `"mural"`, `"tempo"` ou `"colunas"`).
- `casos()` lista os casos que o usuário enxerga.
- `criarCaso(nome)` cria um caso (Mestre).
- `criarPista(painel, { titulo, desc, tipo, img, x, y, coluna, quando: { td, min }, link })` cria uma pista num painel (diário).
- `pistas(painel)` lista as pistas de um painel.

## Licença

MIT. Veja [LICENSE](LICENSE).
