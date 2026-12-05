/* Investigação da Mesa — janela principal (ApplicationV2 nativa).
 * Barra: caso, painéis (meu, grupo e, para o Mestre, o de cada jogador), vista e botões.
 * Corpo: mural, linha do tempo ou colunas (HTML em vistas.js). Gravar é sempre por documento nativo (dados.js),
 * e os ganchos de documento (investigacao.js) redesenham a janela de todo mundo. */
import * as D from "./dados.js";
import { MOD, T, esc } from "./nucleo.js";
import { editarCaso, editarColuna, editarData, editarPista, confirmar, pedirTexto } from "./dialogos.js";

/** Para a janela de criar pista: documento solto nela (uuid) → dados da pista. */
const docParaPista = async (uuid) => D.pistaDeDocumento(await fromUuid(uuid).catch(() => null));
import { Tempo } from "./tempo.js";
import { htmlColunas, htmlLinhaDoTempo, htmlMural, pino } from "./vistas.js";

const { ApplicationV2 } = foundry.applications.api;
const TIPO_ARRASTE = "application/x-investigacao-mesa";
const VISTAS = ["mural", "tempo", "colunas"];
const ZOOM_MIN = 0.4, ZOOM_MAX = 1.6;

/* preferências deste navegador (não vão para o mundo) */
const guardado = (k, padrao) => { try { return localStorage.getItem(`${MOD}.${k}`) ?? padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { localStorage.setItem(`${MOD}.${k}`, String(v)); } catch { /* sem armazenamento */ } };

/* ---------------- menu de contexto simples ---------------- */

function abrirMenu(ev, itens) {
  fecharMenu();
  const lista = itens.filter(Boolean);
  if (!lista.length) return;
  const menu = document.createElement("nav");
  menu.className = "ivm-menu";
  menu.innerHTML = lista.map((it, i) => (it.separador ? `<hr>` : `<button type="button" data-i="${i}"${it.perigo ? ` class="ivm-perigo"` : ""}><i class="${it.icone ?? "fa-solid fa-circle-dot"}"></i> ${esc(it.rotulo)}</button>`)).join("");
  document.body.append(menu);
  const w = menu.offsetWidth || 220, h = menu.offsetHeight || 200;
  menu.style.left = `${Math.min(ev.clientX, window.innerWidth - w - 6)}px`;
  menu.style.top = `${Math.min(ev.clientY, window.innerHeight - h - 6)}px`;
  menu.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]");
    if (!b) return;
    fecharMenu();
    lista[Number(b.dataset.i)]?.acao?.();
  });
  setTimeout(() => {
    document.addEventListener("pointerdown", fecharSeFora, true);
    document.addEventListener("keydown", fecharNoEsc, true);
  });
}
function fecharSeFora(e) { if (!e.target.closest?.(".ivm-menu")) fecharMenu(); }
function fecharNoEsc(e) { if (e.key === "Escape") fecharMenu(); }
function fecharMenu() {
  document.querySelectorAll(".ivm-menu").forEach((m) => m.remove());
  document.removeEventListener("pointerdown", fecharSeFora, true);
  document.removeEventListener("keydown", fecharNoEsc, true);
}

/* ---------------- janela ---------------- */

export class JanelaInvestigacao extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "investigacao-mesa",
    classes: ["ivm-app"],
    tag: "section",
    window: { title: "IVM.Modulo.Nome", icon: "fa-solid fa-magnifying-glass", resizable: true },
    position: { width: 1180, height: 760 }
  };

  casoId = guardado("caso", null);
  painelId = guardado("painel", null);
  vista = VISTAS.includes(guardado("vista", "mural")) ? guardado("vista", "mural") : "mural";
  zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(guardado("zoom", 1)) || 1));
  selecionada = null;
  ocupado = false;     // arrastando: segura o redesenho até soltar
  pendente = false;
  _agendado = null;

  /** Abre (ou traz para frente) a janela. */
  static abrir(opcoes = {}) {
    const j = foundry.applications.instances.get("investigacao-mesa") ?? new JanelaInvestigacao();
    if (opcoes.caso) j.casoId = opcoes.caso;
    if (opcoes.painel) j.painelId = opcoes.painel;
    if (opcoes.vista && VISTAS.includes(opcoes.vista)) j.vista = opcoes.vista;
    j.render({ force: true });
    j.bringToFront?.();
    return j;
  }
  /** Chamado pelos ganchos de documento: redesenha se a janela estiver aberta. */
  static atualizar() {
    const j = foundry.applications.instances.get("investigacao-mesa");
    if (j?.rendered) j.agendar();
  }
  agendar() {
    if (this.ocupado) { this.pendente = true; return; }
    clearTimeout(this._agendado);
    this._agendado = setTimeout(() => this.render(), 60);
  }

  /* ----- estado atual ----- */
  get caso() {
    const lista = D.casos();
    return lista.find((c) => c.id === this.casoId) ?? lista[0] ?? null;
  }
  get painel() {
    const ps = D.paineisDoCaso(this.caso);
    return ps.find((j) => j.id === this.painelId) ?? ps[0] ?? null;
  }
  get title() { return T("Modulo.Nome"); }

  /* ----- HTML ----- */
  async _renderHTML() {
    const lista = D.casos();
    const caso = this.caso;
    if (caso) this.casoId = caso.id;
    const painel = this.painel;
    if (painel) this.painelId = painel.id;
    const editavel = D.podeEditar(painel);
    const gm = game.user.isGM;

    const opcoesCaso = lista.map((c) => {
      const a = D.acessoCaso(c);
      const marca = gm && a.modo === "mestre" ? ` · ${T("Acesso.SoMestre")}` : gm && a.modo === "alguns" ? ` · ${D.textoAcesso(a)}` : "";
      return `<option value="${c.id}"${c.id === caso?.id ? " selected" : ""}>${esc(c.nome + marca)}</option>`;
    }).join("");
    const acesso = caso ? D.acessoCaso(caso) : null;
    const iconeAcesso = { todos: "fa-users", mestre: "fa-user-lock", alguns: "fa-user-check" };
    const seloAcesso = acesso ? `<${gm ? "button type=\"button\" data-acao=\"acesso\"" : "span"} class="ivm-acesso ivm-acesso-${acesso.modo}" data-tooltip="${esc(gm ? T("Acesso.MudarDica") : T("Acesso.QuemVe"))}"><i class="fa-solid ${iconeAcesso[acesso.modo]}"></i> <span>${esc(acesso.modo === "alguns" ? `${T("Acesso.VisivelPara")} ${D.textoAcesso(acesso)}` : D.textoAcesso(acesso))}</span></${gm ? "button" : "span"}>` : "";
    const abas = D.paineisDoCaso(caso).map((j) => {
      const info = D.infoPainel(j);
      const icone = info.tipo === "grupo" ? "fa-solid fa-users" : info.tipo === "missao" ? "fa-solid fa-scroll" : info.dono === game.user.id ? "fa-solid fa-user-secret" : "fa-solid fa-user";
      const oculta = info.tipo === "missao" && gm && D.modoMissao(j) === "oculta";
      return `<button type="button" class="ivm-aba${info.tipo === "missao" ? " ivm-aba-missao" : ""}${j === painel ? " ivm-ativa" : ""}${oculta ? " ivm-oculta" : ""}" data-acao="painel" data-painel="${j.id}"${oculta ? ` data-tooltip="${esc(T("Missao.EscondidaDica"))}"` : ""}><i class="${icone}"></i> ${esc(D.rotuloPainel(j))}${oculta ? ` <i class="fa-solid fa-eye-slash"></i>` : ""}</button>`;
    }).join("");
    const semMeu = caso && !gm && !caso.pessoais.some((j) => D.infoPainel(j).dono === game.user.id);
    const vistas = VISTAS.map((v) => `<button type="button" data-acao="vista" data-vista="${v}" class="${v === this.vista ? "ivm-ativa" : ""}">${esc(T(`Vista.${v}`))}</button>`).join("");

    const barra = `<nav class="ivm-barra">
      ${lista.length ? `<select class="ivm-caso" data-acao="caso" data-tooltip="${esc(T("Caso.Escolher"))}">${opcoesCaso}</select>` : ""}
      ${seloAcesso}
      ${gm ? `<button type="button" class="ivm-botao" data-acao="menu-caso" data-tooltip="${esc(T("Caso.Opcoes"))}"><i class="fa-solid ${lista.length ? "fa-folder-tree" : "fa-folder-plus"}"></i>${lista.length ? "" : ` ${esc(T("Caso.Novo"))}`}</button>` : ""}
      <div class="ivm-abas">${abas}${semMeu ? `<button type="button" class="ivm-aba" data-acao="pedir-painel"><i class="fa-solid fa-hand"></i> ${esc(T("Painel.Pedir"))}</button>` : ""}</div>
      ${painel ? `<div class="ivm-seg">${vistas}</div>` : ""}
      <div class="ivm-direita">${gm && D.infoPainel(painel)?.tipo === "missao" ? this._htmlLiberar(painel) : ""}${editavel ? `<button type="button" class="ivm-botao" data-acao="nova-pista"><i class="fa-solid fa-plus"></i> ${esc(T("Barra.Pista"))}</button><button type="button" class="ivm-botao" data-acao="novo-bilhete"><i class="fa-solid fa-note-sticky"></i> ${esc(T("Barra.Bilhete"))}</button>` : painel ? `<span class="ivm-so-ver"><i class="fa-solid fa-eye"></i> ${esc(T("Painel.SoVer"))}</span>` : ""}</div>
    </nav>`;

    let corpo;
    if (!caso) corpo = `<div class="ivm-vazio"><i class="fa-solid fa-magnifying-glass"></i><p>${esc(gm ? T("Caso.NenhumMestre") : T("Caso.NenhumJogador"))}</p>${gm ? `<button type="button" class="ivm-botao" data-acao="novo-caso"><i class="fa-solid fa-folder-plus"></i> ${esc(T("Caso.Novo"))}</button>` : ""}</div>`;
    else if (!painel) corpo = `<div class="ivm-vazio"><p>${esc(T("Painel.Nenhum"))}</p></div>`;
    else {
      const envio = this._envio();
      const pistas = D.pistas(painel).map((p) => (envio ? { ...p, enviada: envio.destinos.some((d) => D.jaEnviada(p.page, d)) } : p));
      const m = { pistas, fios: D.fios(painel), colunas: D.colunas(painel), editavel, envio, zoom: this.zoom, selecionada: this.selecionada, agora: Tempo.ok() ? Tempo.agora() : null };
      corpo = this.vista === "tempo" ? htmlLinhaDoTempo(m) : this.vista === "colunas" ? htmlColunas(m) : htmlMural(m);
    }
    return `<div class="ivm-raiz${editavel ? " ivm-editavel" : ""}" data-vista="${this.vista}">${barra}<div class="ivm-corpo">${corpo}</div></div>`;
  }

  _replaceHTML(html, conteudo) {
    const rolagens = {};
    for (const s of [".ivm-rolagem", ".ivm-trilha-rolagem", ".ivm-colunas"]) {
      const el = conteudo.querySelector(s);
      if (el) rolagens[s] = [el.scrollLeft, el.scrollTop];
    }
    const primeiraVez = !conteudo.querySelector(".ivm-raiz");
    conteudo.innerHTML = html;
    for (const [s, [x, y]] of Object.entries(rolagens)) { const el = conteudo.querySelector(s); if (el) { el.scrollLeft = x; el.scrollTop = y; } }
    if (primeiraVez || this._centralizar) { this._centralizar = false; requestAnimationFrame(() => this._enquadrar(conteudo)); }
    this._ligar(conteudo);
  }

  /** Rola o mural até onde estão as pistas (ao abrir ou trocar de painel). */
  _enquadrar(raiz) {
    const hoje = raiz.querySelector(".ivm-hoje");
    const trilha = raiz.querySelector(".ivm-trilha-rolagem");
    if (hoje && trilha) { trilha.scrollLeft = Math.max(0, trilha.scrollLeft + hoje.getBoundingClientRect().left - trilha.getBoundingClientRect().left - trilha.clientWidth * 0.6); return; }
    const rol = raiz.querySelector(".ivm-rolagem");
    if (!rol || !this.painel) return;
    const ps = D.pistas(this.painel);
    if (!ps.length) return;
    const minX = Math.min(...ps.map((p) => p.x)), minY = Math.min(...ps.map((p) => p.y));
    rol.scrollLeft = Math.max(0, (minX - 40) * this.zoom);
    rol.scrollTop = Math.max(0, (minY - 40) * this.zoom);
  }

  /* ----- ouvintes ----- */
  _ligar(raiz) {
    const r = raiz.querySelector(".ivm-raiz");
    if (!r) return;
    r.addEventListener("click", (ev) => this._clique(ev));
    r.querySelector("select[data-acao=caso]")?.addEventListener("change", (ev) => { this.casoId = ev.target.value; this.painelId = null; guardar("caso", this.casoId); this._centralizar = true; this.render(); });
    r.addEventListener("dblclick", (ev) => { const el = ev.target.closest("[data-pista]"); if (el) this._editar(el.dataset.pista); });
    r.addEventListener("contextmenu", (ev) => {
      const el = ev.target.closest("[data-pista]");
      if (el) { ev.preventDefault(); this._menuPista(ev, el.dataset.pista); return; }
      const fio = ev.target.closest("[data-fio]");
      if (fio) { ev.preventDefault(); this._menuFio(ev, fio.dataset.fio); }
    });
    const corpo = r.querySelector(".ivm-corpo");
    corpo?.addEventListener("dragover", (ev) => { ev.preventDefault(); });
    corpo?.addEventListener("drop", (ev) => this._soltar(ev));
    r.querySelectorAll(".ivm-aba[data-painel]").forEach((aba) => {
      const destino = game.journal.get(aba.dataset.painel);
      if (!destino || destino === this.painel || !D.podeEditar(destino)) return;
      aba.addEventListener("dragover", (ev) => { if (ev.dataTransfer.types.includes(TIPO_ARRASTE)) { ev.preventDefault(); aba.classList.add("ivm-alvo"); } });
      aba.addEventListener("dragleave", () => aba.classList.remove("ivm-alvo"));
      aba.addEventListener("drop", (ev) => {
        aba.classList.remove("ivm-alvo");
        const id = ev.dataTransfer.getData(TIPO_ARRASTE);
        if (!id) return;
        ev.preventDefault(); ev.stopPropagation();
        this._menuEnviar(ev, id, destino);
      });
    });
    if (this.vista === "mural") this._ligarMural(r);
    if (this.vista === "colunas") this._ligarColunas(r);
    if (this.vista === "tempo") this._ligarTempo(r);
  }

  async _clique(ev) {
    const chip = ev.target.closest(".ivm-chip[data-ir]");
    if (chip) { this._piscar(chip.dataset.ir); return; }
    const b = ev.target.closest("[data-acao]");
    if (!b || b.tagName === "SELECT") return;
    const a = b.dataset.acao;
    if (a === "vista") { this.vista = b.dataset.vista; guardar("vista", this.vista); this._centralizar = true; return this.render(); }
    if (a === "painel") { this.painelId = b.dataset.painel; guardar("painel", this.painelId); this.selecionada = null; this._centralizar = true; return this.render(); }
    if (a === "menu-caso") return this._menuCaso(ev);
    if (a === "acesso") return this._configurarCaso();
    if (a === "enviar") { ev.stopPropagation(); return this._menuEnviar(ev, b.dataset.pista, this._destinosEnvio()); }
    if (a === "liberar") { await D.liberarMissao(this.painel, b.dataset.modo); return; }
    if (a === "novo-caso") return this._novoCaso();
    if (a === "pedir-painel") { game.socket?.emit(`module.${MOD}`, { acao: "pedirPainel", user: game.user.id }); ui.notifications?.info(T("Painel.Pedido")); return; }
    if (a === "nova-pista") return this._nova({ coluna: b.dataset.coluna });
    if (a === "novo-bilhete") return this._nova({ tipo: "bilhete" });
    if (a === "zoom-mais" || a === "zoom-menos") return this._mudarZoom(a === "zoom-mais" ? 0.1 : -0.1);
    if (a === "menu-coluna") return this._menuColuna(ev, b.dataset.coluna);
    if (a === "nova-coluna") {
      const r = await editarColuna({ nome: "", cor: "#6b5a35" }, T("Coluna.Nova"));
      if (r) await D.novaColuna(this.painel, r.nome, r.cor);
    }
  }

  _mudarZoom(d, foco) {
    const rol = this.element?.querySelector(".ivm-rolagem");
    const antes = this.zoom;
    this.zoom = Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, this.zoom + d)) * 100) / 100;
    if (this.zoom === antes) return;
    guardar("zoom", this.zoom);
    if (rol) {
      // mantém o ponto do foco (ou o centro) no mesmo lugar da tela
      const fx = foco?.x ?? rol.clientWidth / 2, fy = foco?.y ?? rol.clientHeight / 2;
      const bx = (rol.scrollLeft + fx) / antes, by = (rol.scrollTop + fy) / antes;
      const q = rol.querySelector(".ivm-quadro");
      if (q) q.style.transform = `scale(${this.zoom})`;
      rol.scrollLeft = bx * this.zoom - fx; rol.scrollTop = by * this.zoom - fy;
      const t = this.element.querySelector(".ivm-zoom span");
      if (t) t.textContent = `${Math.round(this.zoom * 100)}%`;
    }
  }

  /* ----- missões (Mestre): liberar para os jogadores ----- */
  _htmlLiberar(painel) {
    const modo = D.modoMissao(painel);
    const icones = { oculta: "fa-eye-slash", ver: "fa-eye", editar: "fa-pen" };
    return `<div class="ivm-seg ivm-liberar" data-tooltip="${esc(T("Missao.LiberarDica"))}">${D.MODOS_MISSAO.map((m) => `<button type="button" data-acao="liberar" data-modo="${m}" class="${m === modo ? "ivm-ativa" : ""}"><i class="fa-solid ${icones[m]}"></i> ${esc(T(`Missao.Modo.${m}`))}</button>`).join("")}</div>`;
  }

  /* ----- enviar a outro painel ----- */
  /** Destinos do botão "enviar" do painel aberto: do pessoal vai ao grupo; da missão, ao meu painel e ao grupo. */
  _destinosEnvio() {
    const painel = this.painel, caso = this.caso;
    if (!painel || !caso) return [];
    const tipo = D.infoPainel(painel)?.tipo;
    const meu = caso.pessoais.find((j) => D.infoPainel(j).dono === game.user.id);
    let lista = [];
    if (tipo === "pessoal" && D.podeEditar(painel)) lista = [caso.grupo];
    else if (tipo === "missao") lista = [meu, caso.grupo];
    return lista.filter((j) => j && j !== painel && D.podeEditar(j));
  }
  _envio() {
    const destinos = this._destinosEnvio();
    if (!destinos.length) return null;
    const daMissao = D.infoPainel(this.painel)?.tipo === "missao";
    return { destinos, dica: daMissao ? T("Envio.CopiarDaMissao") : T("Envio.Enviar"), icone: daMissao ? "fa-copy" : "fa-share-from-square" };
  }
  _nomeDestino(j) {
    const info = D.infoPainel(j);
    return info.tipo === "grupo" ? T("Painel.Grupo") : info.dono === game.user.id ? T("Painel.Meu") : D.rotuloPainel(j);
  }
  /** Menu "copiar ou mover" para um ou mais painéis de destino. */
  _menuEnviar(ev, id, destinos) {
    const p = this._pista(id);
    const lista = (Array.isArray(destinos) ? destinos : [destinos]).filter((d) => d && d !== this.painel && D.podeEditar(d));
    if (!p || !lista.length) return;
    const podeMover = D.podeEditar(this.painel) && D.infoPainel(this.painel)?.tipo !== "missao";
    const itens = [];
    for (const destino of lista) {
      const nome = this._nomeDestino(destino);
      if (itens.length) itens.push({ separador: true });
      if (D.jaEnviada(p.page, destino)) itens.push({ rotulo: T("Envio.JaEstaEm", { nome }), icone: "fa-solid fa-check", acao: () => {} });
      itens.push({ rotulo: T("Envio.CopiarPara", { nome }), icone: "fa-solid fa-copy", acao: () => this._enviar(p, destino, false) });
      if (podeMover) itens.push({ rotulo: T("Envio.MoverPara", { nome }), icone: "fa-solid fa-share-from-square", acao: () => this._enviar(p, destino, true) });
    }
    abrirMenu(ev, itens);
  }
  async _enviar(p, destino, mover) {
    if (mover) await D.moverPista(p.page, destino);
    else await D.copiarPista(p.page, destino);
    ui.notifications?.info(T(mover ? "Envio.Movida" : "Pista.Copiada", { nome: p.titulo }));
  }
  /** Aba de outro painel (editável) sob o ponteiro, para soltar uma pista nela. */
  _abaSob(x, y) {
    const aba = document.elementsFromPoint(x, y).find((el) => el.matches?.(".ivm-aba[data-painel]"));
    const destino = aba && game.journal.get(aba.dataset.painel);
    return destino && destino !== this.painel && D.podeEditar(destino) ? destino : null;
  }

  /* ----- casos (Mestre) ----- */
  _menuCaso(ev) {
    const caso = this.caso;
    abrirMenu(ev, [
      { rotulo: T("Caso.Novo"), icone: "fa-solid fa-folder-plus", acao: () => this._novoCaso() },
      caso && { rotulo: T("Missao.Nova"), icone: "fa-solid fa-scroll", acao: () => this._novaMissao() },
      ...(D.infoPainel(this.painel)?.tipo === "missao" ? [
        { separador: true },
        { rotulo: T("Missao.Renomear"), icone: "fa-solid fa-pen", acao: async () => { const n = await pedirTexto({ titulo: T("Missao.Renomear"), rotulo: T("Missao.Nome"), valor: D.infoPainel(this.painel).titulo }); if (n) await D.renomearMissao(this.painel, n); } },
        { rotulo: T("Missao.Apagar"), icone: "fa-solid fa-trash", perigo: true, acao: async () => { const j = this.painel; if (await confirmar(T("Missao.Apagar"), T("Missao.ApagarConfirma", { nome: D.infoPainel(j).titulo }))) { await D.apagarPainel(j); this.painelId = null; this.render(); } } },
        { separador: true }
      ] : []),
      caso && { rotulo: T("Caso.Configurar"), icone: "fa-solid fa-pen", acao: () => this._configurarCaso() },
      caso && { rotulo: T("Caso.Permissoes"), icone: "fa-solid fa-lock", acao: () => this._permissoes() },
      caso && { separador: true },
      caso && { rotulo: T("Caso.Apagar"), icone: "fa-solid fa-trash", perigo: true, acao: async () => { if (await confirmar(T("Caso.Apagar"), T("Caso.ApagarConfirma", { nome: caso.nome }))) { await D.apagarCaso(caso); this.casoId = null; this.render(); } } }
    ]);
  }
  /** Permissões nativas do painel aberto (o Mestre pode, por exemplo, deixar o grupo só ver). */
  _permissoes() {
    const p = this.painel;
    if (!p) return;
    const Cfg = foundry.applications.apps?.DocumentOwnershipConfig ?? globalThis.DocumentOwnershipConfig;
    try { new Cfg({ document: p }).render({ force: true }); } catch { p.sheet?.render(true); }
  }
  async _novaMissao() {
    const nome = await pedirTexto({ titulo: T("Missao.Nova"), rotulo: T("Missao.Nome"), valor: "", ok: T("Caso.Criar") });
    if (nome === null) return;
    const j = await D.criarMissao(this.caso, nome);
    if (j) { this.painelId = j.id; guardar("painel", j.id); this._centralizar = true; this.render(); ui.notifications?.info(T("Missao.CriadaEscondida")); }
  }
  /** Nome do caso e quem vê (Mestre). */
  async _configurarCaso() {
    const caso = this.caso;
    if (!caso || !game.user.isGM) return;
    const r = await editarCaso({ titulo: T("Caso.Configurar"), nome: caso.nome, acesso: D.acessoCaso(caso), jogadores: D.jogadores() });
    if (!r) return;
    if (r.nome.trim() && r.nome.trim() !== caso.nome) await D.renomearCaso(caso, r.nome);
    const antes = D.acessoCaso(caso);
    if (JSON.stringify(antes) !== JSON.stringify(r.acesso)) {
      await D.definirAcesso(D.casos().find((c) => c.id === caso.id) ?? caso, r.acesso);
      ui.notifications?.info(T("Acesso.Mudou", { quem: D.textoAcesso(r.acesso) }));
    }
  }
  async _novoCaso() {
    const r = await editarCaso({ titulo: T("Caso.Novo"), jogadores: D.jogadores(), ok: T("Caso.Criar") });
    if (!r) return;
    const c = await D.criarCaso(r.nome, r.acesso);
    this.casoId = c.id; this.painelId = null; guardar("caso", c.id);
    this.render();
  }

  /* ----- pistas ----- */
  _pista(id) { return D.pistas(this.painel).find((p) => p.id === id) ?? null; }

  /** Ponto livre no meio da parte visível do mural, para pista nova. */
  _pontoVisivel() {
    const rol = this.element?.querySelector(".ivm-rolagem");
    const desl = () => Math.round((Math.random() - 0.5) * 80);
    if (!rol) { const n = D.pistas(this.painel).length; return { x: 120 + (n % 6) * 190, y: 80 + Math.floor(n / 6) * 240 }; }
    return { x: (rol.scrollLeft + rol.clientWidth / 2) / this.zoom - 75 + desl(), y: (rol.scrollTop + rol.clientHeight / 2) / this.zoom - 90 + desl() };
  }

  async _nova({ tipo = "pessoa", coluna } = {}) {
    const painel = this.painel;
    if (!D.podeEditar(painel)) return;
    const cols = D.colunas(painel);
    const base = { titulo: "", tipo, img: "", coluna: coluna ?? null, quando: null };
    if (!base.coluna) base.coluna = cols.find((c) => c.id === (tipo === "bilhete" ? "teorias" : "suspeitos"))?.id ?? cols[0]?.id;
    const r = await editarPista(base, { colunas: cols, nova: true, fixarColuna: !!coluna, deDocumento: docParaPista });
    if (!r) return;
    const page = await D.criarPista(painel, { ...r, ...this._pontoVisivel() });
    this.selecionada = page?.id ?? null;
  }

  async _editar(id) {
    const p = this._pista(id);
    if (!p) return;
    if (!D.podeEditar(this.painel)) return p.page.parent.sheet?.render(true, { pageId: p.id });
    const r = await editarPista(p, { colunas: D.colunas(this.painel), deDocumento: docParaPista });
    if (r) await D.atualizarPista(p.page, r);
  }

  _menuPista(ev, id) {
    const p = this._pista(id);
    if (!p) return;
    const painel = this.painel, editavel = D.podeEditar(painel);
    const destinos = D.paineisDoCaso(this.caso).filter((j) => j !== painel && D.podeEditar(j));
    const copiar = destinos.map((j) => {
      const info = D.infoPainel(j);
      const nome = this._nomeDestino(j);
      const rotulo = info.tipo === "grupo" ? T("Pista.CopiarGrupo") : info.dono === game.user.id ? T("Pista.CopiarMeu") : info.tipo === "missao" ? T("Envio.CopiarPara", { nome }) : T("Pista.Entregar", { nome: D.nomeDono(j) });
      return [
        { rotulo, icone: info.tipo === "grupo" ? "fa-solid fa-users" : info.tipo === "missao" ? "fa-solid fa-scroll" : "fa-solid fa-share", acao: () => this._enviar(p, j, false) },
        editavel && D.infoPainel(painel)?.tipo !== "missao" && { rotulo: T("Envio.MoverPara", { nome }), icone: "fa-solid fa-share-from-square", acao: () => this._enviar(p, j, true) }
      ];
    }).flat();
    abrirMenu(ev, [
      editavel && { rotulo: T("Pista.Editar"), icone: "fa-solid fa-pen", acao: () => this._editar(id) },
      editavel && Tempo.ok() && { rotulo: T("Pista.DefinirData"), icone: "fa-solid fa-calendar-day", acao: async () => { const r = await editarData(p); if (r) await D.atualizarPista(p.page, r); } },
      editavel && p.quando && { rotulo: T("Pista.TirarData"), icone: "fa-solid fa-calendar-xmark", acao: () => D.atualizarPista(p.page, { quando: null }) },
      { rotulo: T("Pista.AbrirDiario"), icone: "fa-solid fa-book-open", acao: () => p.page.parent.sheet?.render(true, { pageId: p.id }) },
      p.link && { rotulo: T("Pista.AbrirLink"), icone: "fa-solid fa-link", acao: () => this._abrirLink(p.link) },
      p.img && { rotulo: T("Pista.VerImagem"), icone: "fa-solid fa-image", acao: () => { const IP = foundry.applications.apps?.ImagePopout ?? globalThis.ImagePopout; try { new IP({ src: p.img, window: { title: p.titulo } }).render({ force: true }); } catch { new IP(p.img, { title: p.titulo }).render(true); } } },
      copiar.length && { separador: true },
      ...copiar,
      editavel && { separador: true },
      editavel && { rotulo: T("Pista.Apagar"), icone: "fa-solid fa-trash", perigo: true, acao: async () => { if (await confirmar(T("Pista.Apagar"), T("Pista.ApagarConfirma", { nome: p.titulo }))) await D.apagarPista(p.page); } }
    ]);
  }

  async _abrirLink(uuid) {
    const doc = await fromUuid(uuid).catch(() => null);
    if (!doc) return ui.notifications?.warn(T("Aviso.LinkSumiu"));
    if (doc.documentName === "Scene") return doc.testUserPermission?.(game.user, "LIMITED") ? doc.view() : null;
    if (doc.documentName === "JournalEntryPage") return doc.parent.sheet?.render(true, { pageId: doc.id });
    doc.sheet?.render(true);
  }

  _menuFio(ev, id) {
    const painel = this.painel;
    if (!D.podeEditar(painel)) return;
    const f = D.fios(painel).find((x) => x.id === id);
    if (!f) return;
    abrirMenu(ev, [
      { rotulo: T("Fio.Escrever"), icone: "fa-solid fa-tag", acao: async () => { const t = await pedirTexto({ titulo: T("Fio.Escrever"), rotulo: T("Fio.Texto"), valor: f.rotulo }); if (t !== null) await D.rotularFio(painel, id, t); } },
      { rotulo: T("Fio.Cortar"), icone: "fa-solid fa-scissors", perigo: true, acao: () => D.desligar(painel, id) }
    ]);
  }

  /** Destaca a pista por um instante (ao clicar num vínculo nas colunas). */
  _piscar(id) {
    const el = this.element?.querySelector(`.ivm-corpo [data-pista="${CSS.escape(id)}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    el.classList.remove("ivm-piscar"); void el.offsetWidth; el.classList.add("ivm-piscar");
  }

  /* ----- soltar (arrastar do Foundry ou entre vistas) ----- */
  async _soltar(ev) {
    ev.preventDefault();
    const painel = this.painel;
    if (!D.podeEditar(painel)) return;
    if (ev.dataTransfer?.types?.includes(TIPO_ARRASTE)) return;   // arraste interno: tratado pela vista
    let dados = null;
    try { dados = foundry.applications.ux.TextEditor.implementation.getDragEventData(ev); } catch { try { dados = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { dados = null; } }
    if (!dados?.uuid) return;
    const doc = await fromUuid(dados.uuid).catch(() => null);
    const base = await D.pistaDeDocumento(doc);
    if (!base) return ui.notifications?.warn(T("Aviso.NaoViraPista"));
    let pos = this._pontoVisivel();
    const q = this.element.querySelector(".ivm-quadro");
    if (q && this.vista === "mural") { const r = q.getBoundingClientRect(); pos = { x: (ev.clientX - r.left) / this.zoom - 75, y: (ev.clientY - r.top) / this.zoom - 20 }; }
    const col = ev.target.closest?.("[data-coluna]")?.dataset.coluna;
    if (col) base.coluna = col;
    const page = await D.criarPista(painel, { ...base, ...pos });
    this.selecionada = page?.id ?? null;
  }

  /* ----- mural: mover pistas, puxar fios, arrastar o fundo, zoom ----- */
  _ligarMural(r) {
    const rol = r.querySelector(".ivm-rolagem");
    const quadro = r.querySelector(".ivm-quadro");
    if (!rol || !quadro) return;
    const editavel = D.podeEditar(this.painel);
    const ponto = (ev) => { const q = quadro.getBoundingClientRect(); return { x: (ev.clientX - q.left) / this.zoom, y: (ev.clientY - q.top) / this.zoom }; };

    rol.addEventListener("wheel", (ev) => {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      const b = rol.getBoundingClientRect();
      this._mudarZoom(ev.deltaY < 0 ? 0.1 : -0.1, { x: ev.clientX - b.left, y: ev.clientY - b.top });
    }, { passive: false });

    rol.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0) return;
      const alfinete = ev.target.closest(".ivm-alfinete");
      const peca = ev.target.closest(".ivm-peca");
      if (ev.target.closest(".ivm-enviar")) return;
      if (alfinete && editavel) return this._puxarFio(ev, alfinete.dataset.alfinete, quadro, ponto);
      if (peca) return this._moverPeca(ev, peca, quadro, editavel);
      if (ev.target.closest(".ivm-fio")) return;
      // fundo: arrastar para andar pelo mural
      const x0 = ev.clientX, y0 = ev.clientY, sx = rol.scrollLeft, sy = rol.scrollTop;
      rol.setPointerCapture?.(ev.pointerId);
      rol.classList.add("ivm-andando");
      let andou = false;
      const mover = (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) > 3) andou = true; rol.scrollLeft = sx - (e.clientX - x0); rol.scrollTop = sy - (e.clientY - y0); };
      const fim = () => {
        rol.classList.remove("ivm-andando"); rol.removeEventListener("pointermove", mover); rol.removeEventListener("pointerup", fim); rol.removeEventListener("pointercancel", fim);
        if (!andou && this.selecionada) { this.selecionada = null; this._destacarFios(quadro); }
      };
      rol.addEventListener("pointermove", mover);
      rol.addEventListener("pointerup", fim);
      rol.addEventListener("pointercancel", fim);
    });
    // passar o mouse num fio (camada de toque) destaca o desenho dele
    quadro.querySelectorAll(".ivm-fio[data-fio]").forEach((g) => {
      g.addEventListener("pointerenter", () => { this._fioSob = g.dataset.fio; this._destacarFios(quadro); });
      g.addEventListener("pointerleave", () => { this._fioSob = null; this._destacarFios(quadro); });
    });
    rol.addEventListener("click", (ev) => {
      const fio = ev.target.closest(".ivm-fio");
      if (fio && editavel) this._menuFio(ev, fio.dataset.fio);
    });
    this._destacarFios(quadro);
  }

  /** Fios da pista selecionada ficam em destaque. */
  _destacarFios(quadro) {
    const id = this.selecionada;
    const ligados = new Set(D.fios(this.painel).filter((f) => f.a === id || f.b === id).map((f) => f.id));
    quadro.querySelectorAll(".ivm-fio-desenho").forEach((g) => g.classList.toggle("ivm-destaque", ligados.has(g.dataset.fio) || g.dataset.fio === this._fioSob));
    quadro.querySelectorAll(".ivm-peca").forEach((p) => p.classList.toggle("ivm-selecionada", p.dataset.pista === id));
  }

  _moverPeca(ev, peca, quadro, editavel) {
    const id = peca.dataset.pista;
    const p = this._pista(id);
    if (!p) return;
    const x0 = ev.clientX, y0 = ev.clientY;
    let moveu = false;
    const alf = quadro.querySelector(`.ivm-alfinete[data-alfinete="${CSS.escape(id)}"]`);
    const meus = D.fios(this.painel).filter((f) => f.a === id || f.b === id);
    peca.setPointerCapture?.(ev.pointerId);
    this.ocupado = true;
    const mover = (e) => {
      if (!editavel) return;
      const dx = (e.clientX - x0) / this.zoom, dy = (e.clientY - y0) / this.zoom;
      if (!moveu && Math.hypot(dx, dy) < 3) return;
      if (!moveu) { moveu = true; peca.classList.add("ivm-arrastando"); }
      const aba = this._abaSob(e.clientX, e.clientY);
      this.element.querySelectorAll(".ivm-aba").forEach((a) => a.classList.toggle("ivm-alvo", !!aba && a.dataset.painel === aba.id));
      const nx = Math.max(0, p.x + dx), ny = Math.max(0, p.y + dy);
      peca.style.left = `${nx}px`; peca.style.top = `${ny}px`;
      const pn = pino({ ...p, x: nx, y: ny });
      if (alf) { alf.style.left = `${pn.x - 8}px`; alf.style.top = `${pn.y - 8}px`; }
      for (const f of meus) {
        const lado = f.a === id ? "1" : "2";
        quadro.querySelectorAll(`[data-fio="${CSS.escape(f.id)}"]`).forEach((g) => {
          g.classList.add("ivm-sem-rotulo");
          g.querySelectorAll("rect").forEach((r) => r.setAttribute("display", "none"));
          g.querySelectorAll("line").forEach((l) => { l.setAttribute(`x${lado}`, pn.x); l.setAttribute(`y${lado}`, pn.y); });
        });
      }
    };
    const fim = async (e) => {
      peca.removeEventListener("pointermove", mover); peca.removeEventListener("pointerup", fim); peca.removeEventListener("pointercancel", fim);
      peca.classList.remove("ivm-arrastando");
      this.ocupado = false;
      this.element.querySelectorAll(".ivm-aba.ivm-alvo").forEach((a) => a.classList.remove("ivm-alvo"));
      const destino = moveu && this._abaSob(e.clientX, e.clientY);
      if (destino) {
        this.render();   // a pista volta ao lugar; o menu pergunta se copia ou move
        this._menuEnviar(e, id, destino);
      } else if (moveu) {
        const nx = Math.max(0, p.x + (e.clientX - x0) / this.zoom), ny = Math.max(0, p.y + (e.clientY - y0) / this.zoom);
        await D.atualizarPista(p.page, { x: nx, y: ny });
      } else {
        this.selecionada = this.selecionada === id ? null : id;
        this._destacarFios(quadro);
      }
      if (this.pendente) { this.pendente = false; this.agendar(); }
    };
    peca.addEventListener("pointermove", mover);
    peca.addEventListener("pointerup", fim);
    peca.addEventListener("pointercancel", fim);
  }

  _puxarFio(ev, id, quadro, ponto) {
    ev.stopPropagation();
    const p = this._pista(id);
    if (!p) return;
    const linha = quadro.querySelector(".ivm-fio-novo");
    const a = pino(p);
    linha.setAttribute("x1", a.x); linha.setAttribute("y1", a.y); linha.setAttribute("x2", a.x); linha.setAttribute("y2", a.y);
    linha.style.display = "";
    const alvo = ev.target;
    alvo.setPointerCapture?.(ev.pointerId);
    this.ocupado = true;
    const mover = (e) => { const q = ponto(e); linha.setAttribute("x2", q.x); linha.setAttribute("y2", q.y); };
    const fim = async (e) => {
      alvo.removeEventListener("pointermove", mover); alvo.removeEventListener("pointerup", fim); alvo.removeEventListener("pointercancel", fim);
      linha.style.display = "none";
      this.ocupado = false;
      const sob = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.closest?.("[data-pista],[data-alfinete]"))?.closest("[data-pista],[data-alfinete]");
      const outro = sob?.dataset.pista ?? sob?.dataset.alfinete;
      if (outro && outro !== id) {
        const novo = await D.ligar(this.painel, id, outro);
        if (!novo) ui.notifications?.info(T("Fio.JaExiste"));
      }
      if (this.pendente) { this.pendente = false; this.agendar(); }
    };
    alvo.addEventListener("pointermove", mover);
    alvo.addEventListener("pointerup", fim);
    alvo.addEventListener("pointercancel", fim);
  }

  /* ----- colunas: arrastar cartões entre colunas e reordenar ----- */
  _ligarColunas(r) {
    if (!D.podeEditar(this.painel)) return;
    let arrastado = null;
    const marcador = document.createElement("div");
    marcador.className = "ivm-encaixe";
    r.querySelectorAll(".ivm-cartao[draggable]").forEach((c) => {
      c.addEventListener("dragstart", (ev) => {
        arrastado = c.dataset.pista;
        ev.dataTransfer.setData(TIPO_ARRASTE, arrastado);
        ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "JournalEntryPage", uuid: this._pista(arrastado)?.page.uuid }));
        ev.dataTransfer.effectAllowed = "move";
        this.ocupado = true;
        requestAnimationFrame(() => c.classList.add("ivm-arrastando"));
      });
      c.addEventListener("dragend", () => {
        c.classList.remove("ivm-arrastando"); marcador.remove(); arrastado = null;
        this.ocupado = false;
        if (this.pendente) { this.pendente = false; this.agendar(); }
      });
    });
    r.querySelectorAll(".ivm-coluna").forEach((col) => {
      const lista = col.querySelector(".ivm-lista");
      col.addEventListener("dragover", (ev) => {
        if (!arrastado) return;
        ev.preventDefault();
        const depois = [...lista.querySelectorAll(".ivm-cartao:not(.ivm-arrastando)")].find((c) => { const b = c.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
        if (depois) lista.insertBefore(marcador, depois); else lista.append(marcador);
      });
      col.addEventListener("drop", async (ev) => {
        if (!arrastado) return;
        ev.preventDefault(); ev.stopPropagation();
        const ids = [];
        for (const el of lista.children) {
          if (el === marcador) ids.push(arrastado);
          else if (el.dataset?.pista && el.dataset.pista !== arrastado) ids.push(el.dataset.pista);
        }
        if (!ids.includes(arrastado)) ids.push(arrastado);
        const id = arrastado;
        marcador.remove();
        await D.moverParaColuna(this.painel, id, col.dataset.coluna, ids);
      });
    });
  }

  _menuColuna(ev, id) {
    const painel = this.painel;
    const lista = D.colunas(painel).map((c) => ({ ...c }));
    const i = lista.findIndex((c) => c.id === id);
    if (i < 0) return;
    const trocar = async (j) => { [lista[i], lista[j]] = [lista[j], lista[i]]; await D.salvarColunas(painel, lista); };
    abrirMenu(ev, [
      { rotulo: T("Coluna.Editar"), icone: "fa-solid fa-pen", acao: async () => { const r = await editarColuna(lista[i]); if (r) { lista[i] = { ...lista[i], nome: r.nome.trim() || lista[i].nome, cor: r.cor }; await D.salvarColunas(painel, lista); } } },
      i > 0 && { rotulo: T("Coluna.Esquerda"), icone: "fa-solid fa-arrow-left", acao: () => trocar(i - 1) },
      i < lista.length - 1 && { rotulo: T("Coluna.Direita"), icone: "fa-solid fa-arrow-right", acao: () => trocar(i + 1) },
      lista.length > 1 && { separador: true },
      lista.length > 1 && { rotulo: T("Coluna.Apagar"), icone: "fa-solid fa-trash", perigo: true, acao: async () => {
        if (!(await confirmar(T("Coluna.Apagar"), T("Coluna.ApagarConfirma", { nome: lista[i].nome })))) return;
        const resto = lista.filter((c) => c.id !== id);
        const mud = D.pistas(painel).filter((p) => p.coluna === id).map((p) => ({ _id: p.id, [`flags.${MOD}.pista.coluna`]: resto[0].id }));
        if (mud.length) await painel.updateEmbeddedDocuments("JournalEntryPage", mud);
        await D.salvarColunas(painel, resto);
      } }
    ]);
  }

  /* ----- linha do tempo: soltar uma pista "sem data" na linha pede a data ----- */
  _ligarTempo(r) {
    if (!D.podeEditar(this.painel)) return;
    r.querySelectorAll(".ivm-sem-data .ivm-cartao").forEach((c) => {
      c.setAttribute("draggable", "true");
      c.addEventListener("dragstart", (ev) => { ev.dataTransfer.setData(TIPO_ARRASTE, c.dataset.pista); ev.dataTransfer.effectAllowed = "move"; });
    });
    const trilha = r.querySelector(".ivm-trilha-rolagem");
    trilha?.addEventListener("dragover", (ev) => { if (ev.dataTransfer.types.includes(TIPO_ARRASTE)) { ev.preventDefault(); trilha.classList.add("ivm-alvo"); } });
    trilha?.addEventListener("dragleave", () => trilha.classList.remove("ivm-alvo"));
    trilha?.addEventListener("drop", async (ev) => {
      trilha.classList.remove("ivm-alvo");
      const id = ev.dataTransfer.getData(TIPO_ARRASTE);
      const p = id && this._pista(id);
      if (!p) return;
      ev.preventDefault(); ev.stopPropagation();
      const d = await editarData({ ...p, quando: p.quando ?? Tempo.agora() });
      if (d) await D.atualizarPista(p.page, d);
    });
  }
}
