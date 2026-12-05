/* Investigação da Mesa — Foundry VTT v14
 * Porta de entrada (a que o module.json carrega). O código fica em:
 *   nucleo.js     id do módulo, textos, tipos de pista e ajudantes
 *   tempo.js      datas da linha do tempo (calendário nativo ou Calendário da Mesa)
 *   dados.js      casos, painéis, pistas, fios e colunas, tudo em documentos nativos
 *   vistas.js     HTML do mural, da linha do tempo e das colunas
 *   dialogos.js   diálogos nativos (DialogV2)
 *   janela.js     janela principal (ApplicationV2) e ouvintes */
import * as D from "./dados.js";
import { JanelaInvestigacao } from "./janela.js";
import { MOD, T } from "./nucleo.js";

const cfg = (k) => { try { return game.settings.get(MOD, k); } catch { return true; } };

Hooks.once("init", () => {
  game.settings.register(MOD, "botaoBarra", {
    name: "IVM.Config.BotaoBarra", hint: "IVM.Config.BotaoBarraDica",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => ui.controls?.render?.()
  });
  game.settings.register(MOD, "botaoDiarios", {
    name: "IVM.Config.BotaoDiarios", hint: "IVM.Config.BotaoDiariosDica",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: () => ui.journal?.render?.()
  });
  game.keybindings?.register?.(MOD, "abrir", {
    name: "IVM.Config.Atalho", editable: [], onDown: () => { JanelaInvestigacao.abrir(); return true; }
  });
});

/** Só um Mestre (o ativo) cria os painéis que faltam, para não duplicar. */
const souOMestreAtivo = () => game.user.isGM && (game.users.activeGM ? game.users.activeGM.isSelf ?? game.users.activeGM.id === game.user.id : true);
async function garantir() {
  if (!souOMestreAtivo()) return;
  try { await D.garantirPessoais(); } catch (err) { console.error(`${MOD} | painéis pessoais`, err); }
}

Hooks.once("ready", () => {
  const mod = game.modules.get(MOD);
  mod.api = {
    /** Abre a janela. opcoes: { caso, painel, vista: "mural" | "tempo" | "colunas" } */
    abrir: (opcoes) => JanelaInvestigacao.abrir(opcoes),
    /** Casos que o usuário enxerga. */
    casos: () => D.casos(),
    /** Cria um caso (Mestre). */
    criarCaso: (nome) => D.criarCaso(nome),
    /** Cria uma pista num painel (JournalEntry). dados: { titulo, desc, tipo, img, x, y, coluna, quando: { td, min }, link } */
    criarPista: (painel, dados) => D.criarPista(painel, dados),
    /** Pistas de um painel, já lidas. */
    pistas: (painel) => D.pistas(painel)
  };
  game.socket?.on(`module.${MOD}`, (msg) => { if (msg?.acao === "pedirPainel") garantir(); });
  garantir();
});

/* jogador novo ganha o painel pessoal em cada caso */
Hooks.on("createUser", () => garantir());
Hooks.on("updateUser", (u, mud) => { if ("role" in (mud ?? {})) garantir(); });

/* qualquer mudança em painel ou pista redesenha a janela aberta (de todo mundo) */
const ehDoModulo = (doc) => D.ehPainel(doc) || D.ehPainel(doc?.parent);
for (const h of ["create", "update", "delete"]) {
  Hooks.on(`${h}JournalEntry`, (doc) => { if (ehDoModulo(doc)) JanelaInvestigacao.atualizar(); });
  Hooks.on(`${h}JournalEntryPage`, (doc) => { if (ehDoModulo(doc)) JanelaInvestigacao.atualizar(); });
}
/* missão liberada: avisa o jogador */
Hooks.on("updateJournalEntry", (doc, mud) => {
  if (game.user.isGM || D.infoPainel(doc)?.tipo !== "missao" || !("ownership" in (mud ?? {}))) return;
  if (D.podeVer(doc)) ui.notifications?.info(T("Missao.Liberada", { nome: D.rotuloPainel(doc) }));
});
Hooks.on("updateFolder", (f) => { if (f.getFlag?.(MOD, "caso")) JanelaInvestigacao.atualizar(); });
/* a hora do jogo mexe no marcador "hoje" da linha do tempo */
Hooks.on("updateWorldTime", () => {
  const j = foundry.applications.instances.get("investigacao-mesa");
  if (j?.rendered && j.vista === "tempo") j.agendar();
});

/* botão na barra de controles da cena (ferramentas de token), para todos */
Hooks.on("getSceneControlButtons", (controles) => {
  if (!cfg("botaoBarra")) return;
  const tokens = controles.tokens ?? controles.token;
  if (!tokens?.tools) return;
  tokens.tools[MOD] = {
    name: MOD, title: "IVM.Modulo.Nome", icon: "fa-solid fa-magnifying-glass",
    order: Object.keys(tokens.tools).length, button: true, visible: true,
    onChange: () => JanelaInvestigacao.abrir()
  };
});

/* botão no topo da aba de Diários */
Hooks.on("renderJournalDirectory", (app, html) => {
  if (!cfg("botaoDiarios")) return;
  const raiz = html?.[0] ?? html;
  if (!raiz?.querySelector || raiz.querySelector(".ivm-abrir")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "ivm-abrir";
  b.innerHTML = `<i class="fa-solid fa-magnifying-glass"></i> ${T("Modulo.Nome")}`;
  b.addEventListener("click", () => JanelaInvestigacao.abrir());
  (raiz.querySelector(".header-actions") ?? raiz.querySelector(".directory-header") ?? raiz).append(b);
});
