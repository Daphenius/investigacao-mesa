/* Prévia da janela sem o Foundry: monta um caso de exemplo no Foundry simulado e abre a janela de verdade.
 * Usada por tools/fotografar.mjs (Playwright). Parâmetros da página: ?vista=mural|tempo|colunas&usuario=Lia */
import { criarMundo, comoUsuario } from "../tests/foundry-simulado.mjs";

const q = new URLSearchParams(location.search);
const idioma = q.get("idioma") ?? "pt-BR";
const textos = await (await fetch(`/lang/${idioma}.json`)).json();
const { mestre, jogadores } = criarMundo({ idioma, textos });
const [lia, bruno] = jogadores;
const D = await import("../scripts/dados.js");
const { Tempo } = await import("../scripts/tempo.js");
const { JanelaInvestigacao } = await import("../scripts/janela.js");

game.time.worldTime = (5 * 360 + 6 * 30 + 13) * 86400 + 15 * 3600;   // 14 de Flamerule de 1497, 15:00
const { paineis } = await D.criarCaso("O caso do Farol de Vel'Hara");
const grupo = paineis[0];
const dia12 = Tempo.tdDe(1497, 6, 12), dia13 = dia12 + 1;
const P = {};
const nova = async (chave, autor, d) => { comoUsuario(autor); P[chave] = await D.criarPista(grupo, d); };
await nova("morwen", lia, { titulo: "Lady Morwen", desc: "Nobre de Vel'Hara. Diz que estava em casa.", tipo: "pessoa", x: 110, y: 60, quando: { td: dia12, min: 22 * 60 } });
await nova("taverna", lia, { titulo: "Taverna do Corvo", desc: "Morwen foi vista aqui às 22h.", tipo: "local", x: 410, y: 50, quando: { td: dia12, min: 22 * 60 } });
await nova("farol", mestre, { titulo: "Farol abandonado", desc: "Onde o corpo foi achado.", tipo: "local", x: 1000, y: 50, quando: { td: dia13, min: 0 } });
await nova("carta", mestre, { titulo: "Carta meio queimada", desc: "\"...no farol, à meia-noite. Venha só. — T.\"", tipo: "documento", x: 610, y: 190 });
await nova("thalos", bruno, { titulo: "Capitão Thalos", desc: "Comanda a guarda do porto. Mancava na manhã seguinte.", tipo: "pessoa", x: 850, y: 320, quando: { td: dia13, min: 7 * 60 } });
await nova("adaga", bruno, { titulo: "Adaga com brasão", desc: "Brasão da casa Morwen, lâmina limpa.", tipo: "objeto", x: 320, y: 340, quando: { td: dia13, min: 8 * 60 } });
await nova("sino", lia, { titulo: "O sino tocou", desc: "Sino do farol tocou à meia-noite, mesmo sem sineiro.", tipo: "evento", x: 100, y: 380, quando: { td: dia13, min: 0 } });
await nova("n1", lia, { titulo: "Morwen e Thalos se conheciam?", tipo: "bilhete", x: 570, y: 530 });
await nova("n2", bruno, { titulo: "Quem é \"T.\"?", desc: "Thalos? Ou o tesoureiro?", tipo: "bilhete", x: 1010, y: 540 });
const fio = async (a, b, r = "") => D.ligar(grupo, P[a].id, P[b].id, r);
await fio("morwen", "taverna", "vista às 22h"); await fio("taverna", "carta"); await fio("carta", "farol", "\"no farol\"");
await fio("carta", "thalos", "\"— T.\"?"); await fio("morwen", "adaga", "brasão"); await fio("adaga", "thalos");
await fio("sino", "farol"); await fio("thalos", "n1"); await fio("morwen", "n1");

// painel pessoal da Lia: teorias dela e uma pista já enviada ao grupo
const meuLia = paineis.find((x) => D.infoPainel(x).dono === lia.id);
comoUsuario(lia);
const PL = {};
PL.t1 = await D.criarPista(meuLia, { titulo: "Foi o tesoureiro!", desc: "Ele assina como \"T.\" nos livros do porto.", tipo: "bilhete", x: 520, y: 120 });
PL.t2 = await D.criarPista(meuLia, { titulo: "Morwen protege alguém", tipo: "bilhete", x: 820, y: 300 });
PL.taverna = await D.criarPista(meuLia, { titulo: "Taverna do Corvo", desc: "Morwen foi vista aqui às 22h.", tipo: "local", x: 140, y: 90 });
PL.livro = await D.criarPista(meuLia, { titulo: "Livro do porto", desc: "Páginas de 12 de Flamerule arrancadas.", tipo: "documento", x: 170, y: 380 });
await D.ligar(meuLia, PL.t1.id, PL.livro.id, "assinatura \"T.\"");
await D.ligar(meuLia, PL.t2.id, PL.taverna.id);
const copiaLivro = await D.copiarPista(PL.livro, grupo);
await D.atualizarPista(copiaLivro, { x: 770, y: 520 });

// missão preparada pelo Mestre
comoUsuario(mestre);
const casoObj = D.casos(mestre)[0];
const missao = await D.criarMissao(casoObj, "Resgatar o sineiro");
const PM = {};
PM.sineiro = await D.criarPista(missao, { titulo: "Velho Odo, o sineiro", desc: "Sumiu na noite do crime. A família pede ajuda.", tipo: "pessoa", x: 120, y: 80 });
PM.mapa = await D.criarPista(missao, { titulo: "Mapa do farol", desc: "Há uma porta no porão que não aparece na planta da cidade.", tipo: "documento", x: 470, y: 120 });
PM.gruta = await D.criarPista(missao, { titulo: "Gruta da maré", desc: "Só dá para entrar na maré baixa, de madrugada.", tipo: "local", x: 820, y: 90 });
PM.recompensa = await D.criarPista(missao, { titulo: "Recompensa: 200 po", desc: "Paga pela guilda dos pescadores.", tipo: "bilhete", x: 480, y: 420 });
await D.ligar(missao, PM.sineiro.id, PM.mapa.id, "visto no porão?");
await D.ligar(missao, PM.mapa.id, PM.gruta.id, "túnel");
if (q.get("missao")) await D.liberarMissao(missao, q.get("missao"));

/* casos com acesso restrito: ?caso=mestre (só o Mestre) ou ?caso=alguns (só a Lia) */
const doMestre = await D.criarCaso("Conspiração na corte", { modo: "mestre" });
const gm = doMestre.paineis[0];
await D.criarPista(gm, { titulo: "O tesoureiro é o mandante", desc: "Os jogadores ainda não sabem.", tipo: "bilhete", x: 380, y: 160 });
await D.criarPista(gm, { titulo: "Duque Aldren", desc: "Financia o culto em segredo.", tipo: "pessoa", x: 120, y: 90 });
const daLia = await D.criarCaso("Carta da irmã da Lia", { modo: "alguns", jogadores: [lia.id] });
await D.criarPista(daLia.paineis[0], { titulo: "Carta rasgada", desc: "Só a Lia recebeu.", tipo: "documento", x: 200, y: 120 });

const quem = q.get("usuario") === "Mestre" ? mestre : q.get("usuario") === "Bruno" ? bruno : lia;
comoUsuario(quem);
localStorage.clear();
const j = new JanelaInvestigacao();
j.vista = q.get("vista") ?? "mural";
j.casoId = D.infoPainel(grupo).caso;
j.painelId = q.get("painel") === "meu" ? meuLia.id : q.get("painel") === "missao" ? missao.id : grupo.id;
if (q.get("caso") === "mestre") { j.casoId = doMestre.id; j.painelId = gm.id; }
if (q.get("caso") === "alguns") { j.casoId = daLia.id; j.painelId = null; }
/* ?dialogo=1: troca o DialogV2 por uma imitação simples, só para fotografar o conteúdo do diálogo */
if (q.get("dialogo")) foundry.applications.api.DialogV2 = class {
  static prompt(cfg) {
    const d = document.createElement("dialog");
    d.className = "application dialog ivm-previa-dialogo"; d.open = true; d.style.width = `${cfg.position?.width ?? 440}px`; d.style.left = `${640 - (cfg.position?.width ?? 440) / 2}px`;
    d.innerHTML = `<header class="window-header"><i class="${cfg.window?.icon ?? ""}"></i> ${cfg.window?.title ?? ""}</header><form class="window-content">${cfg.content}<footer class="form-footer"><button type="submit">${cfg.ok?.label ?? "OK"}</button></footer></form>`;
    document.body.append(d);
    cfg.render?.(new Event("render"), { element: d });
    return new Promise((res) => d.querySelector("form").addEventListener("submit", (ev) => { ev.preventDefault(); const b = d.querySelector("button"); res(cfg.ok.callback(ev, b)); d.remove(); }));
  }
};
await j.render();
if (q.get("dialogo") === "pista") j._nova({ tipo: "pessoa" });
if (q.get("dialogo") === "editar") j._editar(P.morwen?.id ?? D.pistas(grupo)[0].id);
if (q.get("dialogo") === "caso") j._novoCaso();
if (q.get("dialogo") === "acesso") { j.casoId = daLia.id; await j.render(); j._configurarCaso(); }
  await new Promise((r) => requestAnimationFrame(r));
// os ganchos de documento redesenham a janela, como no Foundry
for (const h of ["create", "update", "delete"]) for (const t of ["JournalEntry", "JournalEntryPage"]) Hooks.on(`${h}${t}`, () => JanelaInvestigacao.atualizar());
window.__ivm = { D, j, grupo, P, meuLia, PL, missao, doMestre, daLia, lia, bruno, mestre };
document.body.dataset.pronto = "1";
