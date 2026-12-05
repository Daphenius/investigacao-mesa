/* Investigação da Mesa — dados, só com documentos nativos do Foundry.
 *
 *  Caso      = pasta de diários (Folder) dentro da pasta "Investigação da Mesa".
 *  Painel    = diário (JournalEntry) da pasta do caso. O do grupo tem dono "Todos"; o pessoal tem como dono só
 *              o jogador (o Mestre vê tudo, como sempre no Foundry). Quem vê e quem edita é a permissão nativa.
 *  Pista     = página de texto (JournalEntryPage) do painel: nome = título, texto = descrição. Posição no mural,
 *              data, coluna, tipo, imagem e autor ficam em flags.investigacao-mesa.pista.
 *  Fios      = flags.investigacao-mesa.fios do painel, um objeto por id (dois jogadores podem ligar ao mesmo tempo
 *              sem apagar o fio do outro).
 *  Colunas   = flags.investigacao-mesa.colunas do painel.
 *
 * Como tudo é documento nativo, o Foundry já sincroniza entre os jogadores; não há código de rede para isso. */
import { COLUNAS_PADRAO, MOD, T, TIPOS, htmlDeTexto, novoId, textoPuro } from "./nucleo.js";

const NIVEL = () => CONST.DOCUMENT_OWNERSHIP_LEVELS;
const classe = (nome) => CONFIG[nome]?.documentClass ?? globalThis[nome];

/* ---------------- leitura ---------------- */

export const infoPainel = (j) => j?.getFlag?.(MOD, "painel") ?? null;
export const ehPainel = (j) => !!infoPainel(j)?.caso;
export const podeVer = (j, user = game.user) => !!j?.testUserPermission?.(user, "OBSERVER");
export const podeEditar = (j, user = game.user) => !!j?.testUserPermission?.(user, "OWNER");

/** Casos que este usuário enxerga: [{ id, nome, grupo, pessoais: [painel], missoes: [painel], pasta }] em ordem de nome. */
export function casos(user = game.user) {
  const mapa = new Map();
  for (const j of game.journal ?? []) {
    const info = infoPainel(j);
    if (!info?.caso || !podeVer(j, user)) continue;
    let c = mapa.get(info.caso);
    if (!c) { c = { id: info.caso, nome: info.nomeCaso || j.folder?.name || "?", grupo: null, pessoais: [], missoes: [], pasta: j.folder ?? null }; mapa.set(info.caso, c); }
    if (info.tipo === "grupo") { c.grupo = j; c.nome = j.folder?.name || info.nomeCaso || c.nome; c.pasta = j.folder ?? c.pasta; }
    else if (info.tipo === "missao") c.missoes.push(j);
    else c.pessoais.push(j);
  }
  const lista = [...mapa.values()];
  for (const c of lista) {
    c.pessoais.sort((a, b) => nomeDono(a).localeCompare(nomeDono(b)));
    c.missoes.sort((a, b) => (Number(infoPainel(a).criada) || 0) - (Number(infoPainel(b).criada) || 0));
  }
  return lista.sort((a, b) => a.nome.localeCompare(b.nome));
}

export const donoDe = (j) => game.users?.get?.(infoPainel(j)?.dono) ?? null;
export const nomeDono = (j) => donoDe(j)?.name ?? infoPainel(j)?.nomeDono ?? "?";

/** Painéis de um caso, na ordem das abas: o meu, o do grupo, as missões e os dos outros jogadores (o Mestre vê todos). */
export function paineisDoCaso(caso, user = game.user) {
  if (!caso) return [];
  const meu = caso.pessoais.find((j) => infoPainel(j).dono === user.id);
  const outros = caso.pessoais.filter((j) => j !== meu);
  return [meu, caso.grupo, ...(caso.missoes ?? []), ...outros].filter(Boolean);
}
const todosPaineis = (caso) => [caso.grupo, ...caso.pessoais, ...(caso.missoes ?? [])].filter(Boolean);

/** Nome da aba de um painel para este usuário. */
export function rotuloPainel(j, user = game.user) {
  const info = infoPainel(j);
  if (info?.tipo === "grupo") return info.acesso?.modo === "mestre" ? T("Painel.DoMestre") : T("Painel.Grupo");
  if (info?.tipo === "missao") return info.titulo || T("Missao.Missao");
  if (info?.dono === user.id) return T("Painel.Meu");
  return nomeDono(j);
}

/** Colunas do painel (as padrão, se ainda não foram mexidas). */
export function colunas(j) {
  const c = j?.getFlag?.(MOD, "colunas");
  if (Array.isArray(c) && c.length) return c;
  return COLUNAS_PADRAO.map((x) => ({ id: x.id, nome: T(x.chave), cor: x.cor }));
}

/** Fios do painel: [{ id, a, b, rotulo }] (só os que ligam pistas que ainda existem). */
export function fios(j) {
  const f = j?.getFlag?.(MOD, "fios") ?? {};
  return Object.entries(f)
    .filter(([, v]) => v && j.pages?.get?.(v.a) && j.pages?.get?.(v.b))
    .map(([id, v]) => ({ id, a: v.a, b: v.b, rotulo: String(v.rotulo ?? "") }));
}

/** Pistas do painel, já lidas: [{ id, page, titulo, desc, tipo, img, x, y, coluna, ordem, quando, autor, link }] */
export function pistas(j) {
  if (!j?.pages) return [];
  const cols = colunas(j);
  const ids = new Set(cols.map((c) => c.id));
  const lista = [];
  for (const page of j.pages) {
    const f = page.getFlag?.(MOD, "pista");
    if (!f) continue;
    const tipo = TIPOS[f.tipo] ? f.tipo : "objeto";
    const colPadrao = ids.has(TIPOS[tipo].coluna) ? TIPOS[tipo].coluna : cols[0]?.id;
    const q = f.quando && Number.isFinite(Number(f.quando.td)) ? { td: Math.trunc(Number(f.quando.td)), min: f.quando.min == null || f.quando.min === "" ? null : Number(f.quando.min) } : null;
    lista.push({
      id: page.id, page, titulo: page.name ?? "", desc: textoPuro(page.text?.content), tipo,
      img: f.img || (page.type === "image" ? page.src : "") || "",
      x: Number(f.x) || 0, y: Number(f.y) || 0,
      coluna: ids.has(f.coluna) ? f.coluna : colPadrao,
      ordem: Number(f.ordem ?? page.sort ?? 0) || 0,
      quando: q, autor: f.autor ?? null, link: f.link ?? null
    });
  }
  return lista.sort((a, b) => a.ordem - b.ordem);
}

/* ---------------- quem vê o caso ----------------
 * acesso = { modo: "todos" | "mestre" | "alguns", jogadores: [ids] }. Fica no painel do grupo.
 * "todos": todos os jogadores têm painel e editam o do grupo. "mestre": só o Mestre vê o caso.
 * "alguns": só os jogadores escolhidos. Tudo vira permissão nativa dos diários do caso. */

export function acessoCaso(caso) {
  const a = infoPainel(caso?.grupo)?.acesso;
  if (a?.modo === "mestre") return { modo: "mestre", jogadores: [] };
  if (a?.modo === "alguns") return { modo: "alguns", jogadores: (a.jogadores ?? []).filter((id) => game.users?.get?.(id)) };
  return { modo: "todos", jogadores: [] };
}
/** Jogadores que entram no caso. */
export function membros(caso, acesso = acessoCaso(caso)) {
  if (acesso.modo === "mestre") return [];
  if (acesso.modo === "alguns") return jogadores().filter((u) => acesso.jogadores.includes(u.id));
  return jogadores();
}
/** Texto curto de quem vê: "Todos os jogadores", "Só o Mestre" ou "Lia, Bruno". */
export function textoAcesso(acesso) {
  if (acesso.modo === "mestre") return T("Acesso.SoMestre");
  if (acesso.modo === "todos") return T("Acesso.Todos");
  const nomes = acesso.jogadores.map((id) => game.users?.get?.(id)?.name).filter(Boolean);
  return nomes.length ? nomes.join(", ") : T("Acesso.SoMestre");
}
/** Permissões nativas de um painel do caso conforme o acesso. nivel = o que os membros ganham. */
function ownershipPara(acesso, nivel, dono = null) {
  const own = { default: NIVEL().NONE };
  for (const u of jogadores()) own[u.id] = NIVEL().NONE;
  if (dono) { own[dono] = acesso.modo === "mestre" || (acesso.modo === "alguns" && !acesso.jogadores.includes(dono)) ? NIVEL().NONE : NIVEL().OWNER; return own; }
  if (acesso.modo === "todos") { own.default = nivel; for (const u of jogadores()) own[u.id] = nivel; return own; }
  if (acesso.modo === "alguns") for (const id of acesso.jogadores) own[id] = nivel;
  return own;
}
const nivelMissao = (modo) => (modo === "editar" ? NIVEL().OWNER : modo === "ver" ? NIVEL().OBSERVER : NIVEL().NONE);

/** Muda quem vê o caso: painel do grupo, painéis pessoais e missões acompanham. Cria os painéis que faltarem. */
export async function definirAcesso(caso, acesso) {
  if (!game.user.isGM || !caso?.grupo) return;
  const a = acesso?.modo === "mestre" ? { modo: "mestre", jogadores: [] } : acesso?.modo === "alguns" ? { modo: "alguns", jogadores: [...new Set(acesso.jogadores ?? [])] } : { modo: "todos", jogadores: [] };
  await caso.grupo.update({ ownership: ownershipPara(a, NIVEL().OWNER), [`flags.${MOD}.painel.acesso`]: a });
  for (const j of caso.pessoais) await j.update({ ownership: ownershipPara(a, NIVEL().OWNER, infoPainel(j).dono) });
  for (const j of caso.missoes ?? []) await j.update({ ownership: ownershipPara(a, nivelMissao(modoMissao(j))) });
  await garantirPessoais();
}

/* ---------------- casos e painéis (Mestre) ---------------- */

async function pastaRaiz() {
  const existente = game.folders?.find?.((f) => f.type === "JournalEntry" && f.getFlag?.(MOD, "raiz"));
  if (existente) return existente;
  return classe("Folder").create({ name: T("Modulo.Nome"), type: "JournalEntry", color: "#6b4a2b", flags: { [MOD]: { raiz: true } } });
}

function dadosPainel({ caso, nomeCaso, tipo, dono, pasta, acesso = { modo: "todos", jogadores: [] } }) {
  const usuario = dono ? game.users.get(dono) : null;
  const nome = tipo === "grupo" ? `${nomeCaso} · ${T("Painel.Grupo")}` : `${nomeCaso} · ${usuario?.name ?? "?"}`;
  const ownership = tipo === "grupo" ? ownershipPara(acesso, NIVEL().OWNER) : ownershipPara(acesso, NIVEL().OWNER, dono);
  const painel = { caso, nomeCaso, tipo, dono: dono ?? null, nomeDono: usuario?.name ?? null };
  if (tipo === "grupo") painel.acesso = acesso;
  return { name: nome, folder: pasta?.id ?? null, ownership, flags: { [MOD]: { painel, colunas: colunas(null), fios: {} } } };
}

/** Jogadores que ganham painel pessoal: todos que não são Mestre. */
export const jogadores = () => (game.users ?? []).filter((u) => !u.isGM);

/** Cria um caso: pasta, painel do grupo e um painel pessoal para cada jogador que vê o caso. */
export async function criarCaso(nome, acesso = { modo: "todos", jogadores: [] }) {
  if (!game.user.isGM) throw new Error("Só o Mestre cria casos.");
  const nomeCaso = String(nome ?? "").trim() || T("Caso.SemNome");
  const raiz = await pastaRaiz();
  const caso = novoId();
  const pasta = await classe("Folder").create({ name: nomeCaso, type: "JournalEntry", folder: raiz.id, flags: { [MOD]: { caso } } });
  const lista = [dadosPainel({ caso, nomeCaso, tipo: "grupo", pasta, acesso })];
  for (const u of membros(null, acesso)) lista.push(dadosPainel({ caso, nomeCaso, tipo: "pessoal", dono: u.id, pasta, acesso }));
  const JE = classe("JournalEntry");
  const criados = JE.createDocuments ? await JE.createDocuments(lista) : await Promise.all(lista.map((d) => JE.create(d)));
  return { id: caso, pasta, paineis: criados };
}

/** Garante painel pessoal de cada jogador em cada caso (jogador novo, ou que entrou depois do caso criado). */
export async function garantirPessoais() {
  if (!game.user.isGM) return [];
  const faltam = [];
  for (const c of casos(game.user)) {
    if (!c.grupo) continue;
    const acesso = acessoCaso(c);
    for (const u of membros(c, acesso)) {
      if (c.pessoais.some((j) => infoPainel(j).dono === u.id)) continue;
      faltam.push(dadosPainel({ caso: c.id, nomeCaso: c.nome, tipo: "pessoal", dono: u.id, pasta: c.pasta, acesso }));
    }
  }
  if (!faltam.length) return [];
  const JE = classe("JournalEntry");
  return JE.createDocuments ? JE.createDocuments(faltam) : Promise.all(faltam.map((d) => JE.create(d)));
}

/** Renomeia o caso (pasta e nome dos painéis). */
export async function renomearCaso(caso, nome) {
  const novo = String(nome ?? "").trim();
  if (!novo || !game.user.isGM) return;
  if (caso.pasta) await caso.pasta.update({ name: novo });
  for (const j of todosPaineis(caso)) {
    const info = infoPainel(j);
    const fim = info.tipo === "grupo" ? T("Painel.Grupo") : info.tipo === "missao" ? `${T("Missao.Missao")}: ${info.titulo}` : nomeDono(j);
    await j.update({ name: `${novo} · ${fim}`, [`flags.${MOD}.painel.nomeCaso`]: novo });
  }
}

/** Apaga o caso inteiro (painéis e pasta). Só o Mestre; a janela confirma antes. */
export async function apagarCaso(caso) {
  if (!game.user.isGM) return;
  const ids = todosPaineis(caso).map((j) => j.id);
  const JE = classe("JournalEntry");
  if (JE.deleteDocuments) await JE.deleteDocuments(ids);
  else for (const id of ids) await game.journal.get(id)?.delete();
  if (caso.pasta && !game.journal.some((j) => j.folder?.id === caso.pasta.id)) await caso.pasta.delete();
}

/* ---------------- missões (Mestre) ----------------
 * Painel que o Mestre prepara com pistas e libera quando quiser. Começa escondido (dono "Nenhum");
 * liberar é só mudar a permissão nativa do diário: "ver" (Observador) ou "editar" (Dono) para todos. */

export const MODOS_MISSAO = ["oculta", "ver", "editar"];
export function modoMissao(j) {
  const m = infoPainel(j)?.modo;
  if (MODOS_MISSAO.includes(m)) return m;
  const n = Number(j?.ownership?.default ?? 0);
  return n >= NIVEL().OWNER ? "editar" : n >= NIVEL().OBSERVER ? "ver" : "oculta";
}
export async function criarMissao(caso, titulo) {
  if (!game.user.isGM || !caso) return null;
  const t = String(titulo ?? "").trim() || T("Missao.SemNome");
  const [j] = await classe("JournalEntry").createDocuments([{
    name: `${caso.nome} · ${T("Missao.Missao")}: ${t}`, folder: caso.pasta?.id ?? null, ownership: ownershipPara(acessoCaso(caso), NIVEL().NONE),
    flags: { [MOD]: { painel: { caso: caso.id, nomeCaso: caso.nome, tipo: "missao", titulo: t, criada: Date.now(), modo: "oculta" }, colunas: colunas(null), fios: {} } }
  }]);
  return j;
}
export async function liberarMissao(j, modo) {
  if (!game.user.isGM || infoPainel(j)?.tipo !== "missao" || !MODOS_MISSAO.includes(modo)) return;
  const caso = casos(game.user).find((c) => c.id === infoPainel(j).caso);
  return j.update({ ownership: ownershipPara(acessoCaso(caso), nivelMissao(modo)), [`flags.${MOD}.painel.modo`]: modo });
}
export async function renomearMissao(j, titulo) {
  const t = String(titulo ?? "").trim();
  const info = infoPainel(j);
  if (!t || !game.user.isGM || info?.tipo !== "missao") return;
  return j.update({ name: `${info.nomeCaso} · ${T("Missao.Missao")}: ${t}`, [`flags.${MOD}.painel.titulo`]: t });
}
export async function apagarPainel(j) {
  if (!game.user.isGM || infoPainel(j)?.tipo !== "missao") return;
  return j.delete();
}

/* ---------------- pistas ---------------- */

/** Cria uma pista no painel. d = { titulo, desc, tipo, img, x, y, coluna, quando, link } */
export async function criarPista(painel, d = {}) {
  const tipo = TIPOS[d.tipo] ? d.tipo : "objeto";
  const existentes = pistas(painel);
  const ordem = Math.max(0, ...existentes.map((p) => p.ordem)) + 1;
  const flag = {
    tipo, img: d.img ?? "", x: Math.round(Number(d.x) || 0), y: Math.round(Number(d.y) || 0),
    coluna: d.coluna ?? null, ordem, quando: d.quando ?? null, autor: d.autor ?? game.user.id, link: d.link ?? null
  };
  const nome = String(d.titulo ?? "").trim() || (tipo === "bilhete" ? T("Pista.NovoBilhete") : T("Pista.NovaPista"));
  const [page] = await painel.createEmbeddedDocuments("JournalEntryPage", [{
    name: nome, type: "text", sort: ordem * 1000,
    text: { content: htmlDeTexto(d.desc ?? ""), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS?.HTML ?? 1 },
    flags: { [MOD]: { pista: flag } }
  }]);
  return page;
}

/** Muda campos da pista (só os que vierem). */
export async function atualizarPista(page, d = {}) {
  const mud = {};
  if (d.titulo !== undefined) mud.name = String(d.titulo).trim() || page.name;
  if (d.desc !== undefined) mud["text.content"] = htmlDeTexto(d.desc);
  for (const k of ["tipo", "img", "x", "y", "coluna", "ordem", "quando", "link"]) {
    if (d[k] !== undefined) mud[`flags.${MOD}.pista.${k}`] = (k === "x" || k === "y") ? Math.round(Number(d[k]) || 0) : d[k];
  }
  if (!Object.keys(mud).length) return page;
  return page.update(mud);
}

/** Apaga a pista e os fios ligados a ela. */
export async function apagarPista(page) {
  const painel = page.parent;
  for (const f of fios(painel)) if (f.a === page.id || f.b === page.id) await painel.unsetFlag(MOD, `fios.${f.id}`);
  return page.delete();
}

/** Copia a pista para outro painel (a cópia lembra o autor original e a original lembra para onde foi). */
export async function copiarPista(page, destino) {
  const p = pistas(page.parent).find((x) => x.id === page.id);
  if (!p || !destino) return null;
  const nova = await criarPista(destino, { titulo: p.titulo, desc: "", tipo: p.tipo, img: p.img, x: p.x, y: p.y, quando: p.quando, link: p.link, autor: p.autor });
  const mud = { "text.content": page.text?.content ?? "" };
  // coluna: a mesma, se o painel de destino tiver uma coluna com essa id
  if (p.coluna && colunas(destino).some((c) => c.id === p.coluna)) mud[`flags.${MOD}.pista.coluna`] = p.coluna;
  await nova.update(mud);
  if (podeEditar(page.parent)) await page.setFlag(MOD, `pista.enviada.${destino.id}`, nova.id);
  return nova;
}

/** Move a pista para outro painel: copia e apaga a original (com os fios dela). */
export async function moverPista(page, destino) {
  const nova = await copiarPista(page, destino);
  if (nova) await apagarPista(page);
  return nova;
}

/** A pista já foi enviada a este painel (e a cópia ainda existe lá)? */
export function jaEnviada(page, destino) {
  const id = page?.getFlag?.(MOD, `pista.enviada.${destino?.id}`);
  return !!(id && destino?.pages?.get?.(id));
}

/** Reordena as pistas de uma coluna (lista de ids na ordem nova) e põe a pista arrastada nela. */
export async function moverParaColuna(painel, idPista, coluna, idsNaOrdem) {
  const mud = idsNaOrdem.map((id, i) => ({ _id: id, [`flags.${MOD}.pista.ordem`]: i + 1 }));
  const alvo = mud.find((m) => m._id === idPista);
  if (alvo) alvo[`flags.${MOD}.pista.coluna`] = coluna;
  else mud.push({ _id: idPista, [`flags.${MOD}.pista.coluna`]: coluna });
  return painel.updateEmbeddedDocuments("JournalEntryPage", mud);
}

/* ---------------- fios ---------------- */

export async function ligar(painel, a, b, rotulo = "") {
  if (!a || !b || a === b) return null;
  if (fios(painel).some((f) => (f.a === a && f.b === b) || (f.a === b && f.b === a))) return null;
  const id = novoId();
  await painel.setFlag(MOD, `fios.${id}`, { a, b, rotulo });
  return id;
}
export const rotularFio = (painel, id, rotulo) => painel.setFlag(MOD, `fios.${id}.rotulo`, String(rotulo ?? ""));
export const desligar = (painel, id) => painel.unsetFlag(MOD, `fios.${id}`);

/* ---------------- colunas ---------------- */

export const salvarColunas = (painel, lista) => painel.setFlag(MOD, "colunas", lista);
export async function novaColuna(painel, nome, cor = "#6b5a35") {
  const lista = colunas(painel).map((c) => ({ ...c }));
  lista.push({ id: novoId(), nome: String(nome ?? "").trim() || T("Coluna.Nova"), cor });
  return salvarColunas(painel, lista);
}

/* ---------------- arrastar do Foundry ---------------- */

/** Ator, Item, Cena, diário ou página solta no painel → dados de uma pista nova (com imagem e link). */
export async function pistaDeDocumento(doc) {
  if (!doc) return null;
  const nome = doc.documentName;
  const base = { titulo: doc.name ?? "", link: doc.uuid, desc: "" };
  if (nome === "Actor") return { ...base, tipo: "pessoa", img: doc.img ?? doc.prototypeToken?.texture?.src ?? "" };
  if (nome === "Item") return { ...base, tipo: "objeto", img: doc.img ?? "" };
  if (nome === "Scene") return { ...base, tipo: "local", img: doc.thumb ?? doc.background?.src ?? "" };
  if (nome === "JournalEntryPage") {
    const img = doc.type === "image" ? doc.src ?? "" : "";
    return { ...base, tipo: img ? "objeto" : "documento", img, desc: textoPuro(doc.text?.content).slice(0, 400) };
  }
  if (nome === "JournalEntry") return { ...base, tipo: "documento", img: "" };
  if (nome === "Tile") return { ...base, titulo: T("Pista.NovaPista"), tipo: "objeto", img: doc.texture?.src ?? "" };
  return null;
}
