/* Investigação da Mesa — utilidades comuns: id do módulo, textos (idioma), tipos de pista e pequenos ajudantes.
 * Nada aqui grava no mundo; serve para todas as outras partes. */

export const MOD = "investigacao-mesa";
const PREFIXO = "IVM";

/** Texto da chave ("Janela.Mural") no idioma do Foundry; com dados, troca os {campos}.
 *  Sem a chave aparece a própria chave, para a falta ficar visível. */
export function T(chave, dados) {
  const c = String(chave ?? "");
  let s = c;
  try { const k = `${PREFIXO}.${c}`; if (game.i18n?.has?.(k)) s = game.i18n.localize(k); } catch { /* idioma ainda não carregou */ }
  if (dados) s = s.replace(/\{(\w+)\}/g, (m, n) => (dados[n] !== undefined ? String(dados[n]) : m));
  return s;
}

/** Escapa texto para HTML (nome de pista, rótulo de fio, nome de jogador). */
export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
}

/** Texto puro de um HTML (descrição da página do diário), em uma linha. */
export function textoPuro(html) {
  return String(html ?? "")
    .replace(/<\s*br\s*\/?>/gi, " ").replace(/<\/(p|div|li|h\d)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

/** Texto (com quebras de linha) → HTML de parágrafos para a página do diário. */
export function htmlDeTexto(txt) {
  const partes = String(txt ?? "").split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return partes.map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
}

/** Tipos de pista: cor da etiqueta, fundo da foto e coluna onde cai por padrão. */
export const TIPOS = {
  pessoa:    { cor: "#7b3b3b", fundo: "linear-gradient(160deg,#5c4a3e,#2b2320)", coluna: "suspeitos",  icone: "fa-solid fa-user" },
  local:     { cor: "#35566b", fundo: "linear-gradient(160deg,#3e5566,#1c2730)", coluna: "locais",     icone: "fa-solid fa-house" },
  objeto:    { cor: "#5b6b35", fundo: "linear-gradient(160deg,#4a4f3a,#20231a)", coluna: "evidencias", icone: "fa-solid fa-gem" },
  documento: { cor: "#6b5a35", fundo: "linear-gradient(160deg,#6a5940,#2e2518)", coluna: "evidencias", icone: "fa-solid fa-scroll" },
  evento:    { cor: "#5a3b6b", fundo: "linear-gradient(160deg,#4c3c5c,#211a29)", coluna: "evidencias", icone: "fa-solid fa-bell" },
  bilhete:   { cor: "#8a6d1a", fundo: "#fdf3c8",                                  coluna: "teorias",    icone: "fa-solid fa-note-sticky" }
};
export const nomeTipo = (t) => T(`Tipo.${TIPOS[t] ? t : "objeto"}`);

/** Colunas que todo painel novo ganha (o nome é traduzido na hora de criar e depois é do usuário). */
export const COLUNAS_PADRAO = [
  { id: "suspeitos",  chave: "Coluna.Suspeitos",  cor: "#7b3b3b" },
  { id: "locais",     chave: "Coluna.Locais",     cor: "#35566b" },
  { id: "evidencias", chave: "Coluna.Evidencias", cor: "#5b6b35" },
  { id: "teorias",    chave: "Coluna.Teorias",    cor: "#8a6d1a" }
];

/** Cores dos alfinetes do mural (sorteadas pela id da pista, sempre a mesma para a mesma pista). */
export const ALFINETES = ["#c0392b", "#ecf0f1", "#2c3e50", "#d4a017", "#2e7d5b"];
export function hashTexto(s) { let h = 0; for (const ch of String(s ?? "")) h = (h * 31 + ch.codePointAt(0)) | 0; return Math.abs(h); }
export const corAlfinete = (id) => ALFINETES[hashTexto(id) % ALFINETES.length];
/** Inclinação leve de cada foto (-5 a 5 graus), estável pela id. */
export const inclinacao = (id) => (hashTexto(`${id}r`) % 11) - 5;

export const novoId = () => (globalThis.foundry?.utils?.randomID?.() ?? Math.random().toString(36).slice(2, 18));

/** Avisa no console uma vez só por mensagem (erros que se repetiriam a cada desenho). */
const avisados = new Set();
export function avisoUmaVez(msg, err) {
  if (avisados.has(msg)) return;
  avisados.add(msg);
  console.warn(`${MOD} | ${msg}`, err ?? "");
}
