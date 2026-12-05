/* Testes dos dados (casos, painéis, pistas, fios, colunas) e das vistas, com o Foundry simulado. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarMundo, comoUsuario } from "./foundry-simulado.mjs";

const textos = JSON.parse(readFileSync(new URL("../lang/pt-BR.json", import.meta.url), "utf8"));
const { mestre, jogadores } = criarMundo({ textos });
const D = await import("../scripts/dados.js");
const V = await import("../scripts/vistas.js");
const { Tempo } = await import("../scripts/tempo.js");
const [lia, bruno] = jogadores;
let ok = 0;
const teste = async (nome, fn) => { await fn(); ok++; console.log(`  ✓ ${nome}`); };

await teste("Mestre cria caso com painel do grupo e um pessoal por jogador", async () => {
  const c = await D.criarCaso("O Farol");
  assert.equal(c.paineis.length, 3);
  const lista = D.casos(mestre);
  assert.equal(lista.length, 1);
  assert.equal(lista[0].nome, "O Farol");
  assert.ok(lista[0].grupo);
  assert.equal(lista[0].pessoais.length, 2);
});

await teste("permissões nativas: cada jogador vê o seu e o do grupo, não o do outro", async () => {
  const c = D.casos(lia)[0];
  const ps = D.paineisDoCaso(c, lia);
  assert.equal(ps.length, 2);
  assert.equal(D.rotuloPainel(ps[0], lia), "Meu painel");
  assert.equal(D.rotuloPainel(ps[1], lia), "Painel do grupo");
  assert.ok(ps.every((j) => D.podeEditar(j, lia)));
  const doBruno = D.casos(mestre)[0].pessoais.find((j) => D.infoPainel(j).dono === bruno.id);
  assert.equal(D.podeVer(doBruno, lia), false);
  assert.equal(D.paineisDoCaso(D.casos(mestre)[0], mestre).length, 3);
});

await teste("jogador cria pista no painel do grupo; ela vira página de texto do diário", async () => {
  comoUsuario(lia);
  const grupo = D.casos(lia)[0].grupo;
  const page = await D.criarPista(grupo, { titulo: "Lady Morwen", desc: "Nobre.\nDiz que estava em casa.", tipo: "pessoa", x: 120.4, y: 70 });
  assert.equal(page.type, "text");
  assert.match(page.text.content, /<p>Nobre\.<br>Diz que estava em casa\.<\/p>/);
  const [p] = D.pistas(grupo);
  assert.equal(p.titulo, "Lady Morwen");
  assert.equal(p.x, 120);
  assert.equal(p.coluna, "suspeitos");
  assert.equal(p.autor, lia.id);
  assert.equal(p.desc, "Nobre. Diz que estava em casa.");
});

await teste("fios: ligar, não duplicar, rotular e cortar ao apagar a pista", async () => {
  const grupo = D.casos(lia)[0].grupo;
  const a = D.pistas(grupo)[0].page;
  const b = await D.criarPista(grupo, { titulo: "Taverna do Corvo", tipo: "local" });
  const id = await D.ligar(grupo, a.id, b.id, "vista às 22h");
  assert.ok(id);
  assert.equal(await D.ligar(grupo, b.id, a.id), null);
  await D.rotularFio(grupo, id, "vista às 23h");
  assert.equal(D.fios(grupo)[0].rotulo, "vista às 23h");
  const c = await D.criarPista(grupo, { titulo: "Temporária" });
  await D.ligar(grupo, c.id, a.id);
  assert.equal(D.fios(grupo).length, 2);
  await D.apagarPista(c);
  assert.equal(D.fios(grupo).length, 1);
  assert.equal(D.pistas(grupo).length, 2);
});

await teste("copiar pista do grupo para o meu painel", async () => {
  const c = D.casos(lia)[0];
  const meu = D.paineisDoCaso(c, lia)[0];
  const orig = D.pistas(c.grupo)[0];
  await D.copiarPista(orig.page, meu);
  const [copia] = D.pistas(meu);
  assert.equal(copia.titulo, orig.titulo);
  assert.equal(copia.page.text.content, orig.page.text.content);
  assert.equal(copia.autor, lia.id);
});

await teste("enviar teoria do meu painel ao grupo: copiar marca como enviada, mover tira do meu", async () => {
  const c = D.casos(lia)[0];
  const meu = D.paineisDoCaso(c, lia)[0];
  const teoria = await D.criarPista(meu, { titulo: "Foi o tesoureiro", tipo: "bilhete" });
  assert.equal(D.jaEnviada(teoria, c.grupo), false);
  const copia = await D.copiarPista(teoria, c.grupo);
  assert.equal(D.jaEnviada(teoria, c.grupo), true);
  assert.equal(D.pistas(c.grupo).find((p) => p.id === copia.id).coluna, "teorias");
  const outra = await D.criarPista(meu, { titulo: "Thalos mente", tipo: "bilhete" });
  const antes = D.pistas(meu).length;
  await D.moverPista(outra, c.grupo);
  assert.equal(D.pistas(meu).length, antes - 1);
  assert.ok(D.pistas(c.grupo).some((p) => p.titulo === "Thalos mente"));
  for (const p of D.pistas(c.grupo).filter((x) => ["Foi o tesoureiro", "Thalos mente"].includes(x.titulo))) await D.apagarPista(p.page);
  for (const p of D.pistas(meu).filter((x) => x.titulo === "Foi o tesoureiro")) await D.apagarPista(p.page);
});

await teste("missão: Mestre prepara escondida, libera para ver e jogador copia pista para o seu painel", async () => {
  comoUsuario(mestre);
  const caso = D.casos(mestre)[0];
  const m = await D.criarMissao(caso, "Resgatar o sineiro");
  await D.criarPista(m, { titulo: "Mapa do farol", tipo: "documento" });
  assert.equal(D.modoMissao(m), "oculta");
  assert.equal(D.casos(lia)[0].missoes.length, 0);
  await D.liberarMissao(m, "ver");
  comoUsuario(lia);
  const c = D.casos(lia)[0];
  assert.equal(c.missoes.length, 1);
  assert.equal(D.rotuloPainel(c.missoes[0], lia), "Resgatar o sineiro");
  assert.equal(D.podeEditar(c.missoes[0], lia), false);
  assert.deepEqual(D.paineisDoCaso(c, lia).map((j) => D.infoPainel(j).tipo), ["pessoal", "grupo", "missao"]);
  const meu = D.paineisDoCaso(c, lia)[0];
  const [mapa] = D.pistas(c.missoes[0]);
  await D.copiarPista(mapa.page, meu);
  assert.ok(D.pistas(meu).some((p) => p.titulo === "Mapa do farol"));
  assert.equal(mapa.page.getFlag("investigacao-mesa", "pista.enviada"), undefined);   // jogador não grava na missão
  await D.liberarMissao(c.missoes[0], "editar");   // só o Mestre muda
  assert.equal(D.modoMissao(c.missoes[0]), "ver");
  comoUsuario(mestre);
  await D.liberarMissao(m, "editar");
  assert.equal(D.podeEditar(m, lia), true);
  await D.renomearMissao(m, "Achar o sineiro");
  assert.equal(D.infoPainel(m).titulo, "Achar o sineiro");
  for (const p of D.pistas(meu).filter((x) => x.titulo === "Mapa do farol")) await D.apagarPista(p.page);
  await D.apagarPainel(m);
  comoUsuario(lia);
});

await teste("colunas: mover pista para outra coluna reordena", async () => {
  const grupo = D.casos(lia)[0].grupo;
  const [morwen, taverna] = D.pistas(grupo);
  await D.moverParaColuna(grupo, morwen.id, "locais", [morwen.id, taverna.id]);
  const ps = D.pistas(grupo);
  assert.equal(ps.find((p) => p.id === morwen.id).coluna, "locais");
  assert.deepEqual(ps.filter((p) => p.coluna === "locais").map((p) => p.titulo), ["Lady Morwen", "Taverna do Corvo"]);
  await D.novaColuna(grupo, "Motivos", "#123456");
  assert.equal(D.colunas(grupo).length, 5);
});

await teste("datas: calendário nativo, texto e linha do tempo com marcador de hoje", async () => {
  game.time.worldTime = (5 * 360 + 6 * 30 + 13) * 86400 + 9 * 3600;   // 14 de Flamerule de 1497, 09:00
  const hoje = Tempo.agora();
  assert.equal(Tempo.textoDia(hoje.td), "14 de Flamerule de 1497");
  assert.equal(Tempo.textoHora(hoje.min), "09:00");
  const td = Tempo.tdDe(1497, 6, 12);
  assert.equal(td, hoje.td - 2);
  assert.equal(Tempo.tdDe(1497, 6, 31), null);
  const grupo = D.casos(lia)[0].grupo;
  const [morwen, taverna] = D.pistas(grupo);
  await D.atualizarPista(morwen.page, { quando: { td, min: 22 * 60 } });
  await D.atualizarPista(taverna.page, { quando: { td: hoje.td + 1, min: null } });
  const dias = V.diasDaLinha(D.pistas(grupo), hoje);
  assert.deepEqual(dias.map((d) => d.td), [td, hoje.td, hoje.td + 1]);
  assert.ok(dias[1].itens[0].hoje);
  const html = V.htmlLinhaDoTempo({ pistas: D.pistas(grupo), agora: hoje });
  assert.match(html, /12 de Flamerule de 1497/);
  assert.match(html, /22:00/);
  assert.match(html, /hoje no jogo/);
});

await teste("vistas montam sem erro e escapam texto do usuário", async () => {
  const grupo = D.casos(lia)[0].grupo;
  await D.criarPista(grupo, { titulo: "<script>x</script>", tipo: "bilhete" });
  const m = { pistas: D.pistas(grupo), fios: D.fios(grupo), colunas: D.colunas(grupo), editavel: true, zoom: 1, agora: Tempo.agora() };
  for (const h of [V.htmlMural(m), V.htmlColunas(m), V.htmlLinhaDoTempo(m)]) {
    assert.ok(!h.includes("<script>"));
    assert.ok(h.includes("&lt;script&gt;"));
  }
  assert.match(V.htmlMural(m), /vista às 23h/);
});

await teste("arrastar do Foundry: ator vira pessoa com imagem e link", async () => {
  const ator = { documentName: "Actor", name: "Capitão Thalos", img: "tokens/thalos.webp", uuid: "Actor.abc" };
  const d = await D.pistaDeDocumento(ator);
  assert.deepEqual([d.tipo, d.img, d.link], ["pessoa", "tokens/thalos.webp", "Actor.abc"]);
  assert.equal((await D.pistaDeDocumento({ documentName: "Scene", name: "Farol", thumb: "t.webp", uuid: "Scene.x" })).tipo, "local");
});

await teste("jogador novo ganha painel pessoal nos casos que já existem", async () => {
  comoUsuario(mestre);
  game.users.set("novo00000000000", Object.assign(Object.create(Object.getPrototypeOf(lia)), { ...lia, _source: { ...lia._source, _id: "novo00000000000", name: "Caio" }, id: "novo00000000000", name: "Caio" }));
  game.users.activeGM = mestre;
  const criados = await D.garantirPessoais();
  assert.equal(criados.length, 1);
  assert.equal(D.casos(mestre)[0].pessoais.length, 3);
  assert.equal((await D.garantirPessoais()).length, 0);
});

await teste("caso do Mestre: jogadores não veem nada, nem painel pessoal é criado", async () => {
  comoUsuario(mestre);
  const c = await D.criarCaso("Conspiração", { modo: "mestre" });
  assert.equal(c.paineis.length, 1);
  const caso = D.casos(mestre).find((x) => x.id === c.id);
  assert.deepEqual(D.acessoCaso(caso), { modo: "mestre", jogadores: [] });
  assert.equal(D.textoAcesso(D.acessoCaso(caso)), "Só o Mestre");
  assert.equal(D.rotuloPainel(caso.grupo, mestre), "Painel do Mestre");
  for (const u of D.jogadores()) assert.equal(D.casos(u).some((x) => x.id === c.id), false);
  const m = await D.criarMissao(caso, "Pista secreta");
  await D.liberarMissao(m, "ver");
  assert.equal(D.podeVer(m, lia), false, "missão liberada num caso do Mestre continua só do Mestre");
  assert.equal((await D.garantirPessoais()).filter((j) => D.infoPainel(j).caso === c.id).length, 0);
});

await teste("caso para alguns jogadores: só os escolhidos veem e ganham painel", async () => {
  comoUsuario(mestre);
  const c = await D.criarCaso("Segredo da Lia", { modo: "alguns", jogadores: [lia.id] });
  const caso = D.casos(mestre).find((x) => x.id === c.id);
  assert.equal(caso.pessoais.length, 1);
  assert.equal(D.infoPainel(caso.pessoais[0]).dono, lia.id);
  assert.equal(D.textoAcesso(D.acessoCaso(caso)), "Lia");
  assert.ok(D.casos(lia).some((x) => x.id === c.id));
  assert.ok(D.podeEditar(caso.grupo, lia));
  assert.equal(D.casos(bruno).some((x) => x.id === c.id), false);
  const m = await D.criarMissao(caso, "Bilhete");
  await D.liberarMissao(m, "editar");
  assert.ok(D.podeEditar(m, lia));
  assert.equal(D.podeVer(m, bruno), false);
});

await teste("mudar quem vê: abrir para todos, depois fechar só para o Mestre", async () => {
  comoUsuario(mestre);
  const id = D.casos(mestre).find((x) => x.nome === "Segredo da Lia").id;
  const achar = () => D.casos(mestre).find((x) => x.id === id);
  await D.definirAcesso(achar(), { modo: "todos" });
  assert.equal(achar().pessoais.length, D.jogadores().length, "quem entrou ganha painel");
  assert.ok(D.casos(bruno).some((x) => x.id === id));
  assert.ok(D.podeEditar(achar().grupo, bruno));
  const missao = achar().missoes[0];
  assert.equal(D.modoMissao(missao), "editar");
  assert.ok(D.podeEditar(missao, bruno), "missão liberada acompanha o caso");
  const pBruno = achar().pessoais.find((j) => D.infoPainel(j).dono === bruno.id);
  assert.equal(D.podeVer(pBruno, lia), false, "painel pessoal continua só do dono");
  await D.definirAcesso(achar(), { modo: "mestre" });
  for (const u of D.jogadores()) assert.equal(D.casos(u).some((x) => x.id === id), false);
  assert.equal(achar().pessoais.length, D.jogadores().length, "painéis pessoais ficam guardados, só escondidos");
  await D.definirAcesso(achar(), { modo: "alguns", jogadores: [bruno.id] });
  assert.ok(D.podeEditar(pBruno, bruno));
  assert.equal(D.casos(lia).some((x) => x.id === id), false);
});

await teste("renomear e apagar caso", async () => {
  const c = D.casos(mestre).find((x) => x.nome === "O Farol");
  await D.renomearCaso(c, "O caso do Farol");
  assert.equal(D.casos(mestre).find((x) => x.id === c.id).grupo.name, "O caso do Farol · Painel do grupo");
  const n = D.casos(mestre).length;
  await D.apagarCaso(D.casos(mestre).find((x) => x.nome === "O caso do Farol"));
  assert.equal(D.casos(mestre).length, n - 1);
});

console.log(`dados: ${ok} testes ok`);
