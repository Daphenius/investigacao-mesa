/* Investigação da Mesa — diálogos nativos (DialogV2): pista, nome de caso, rótulo de fio, coluna. */
import { T, TIPOS, esc, nomeTipo, textoPuro } from "./nucleo.js";
import { Tempo } from "./tempo.js";
import { pecaMural } from "./vistas.js";

const DialogV2 = () => foundry.applications.api.DialogV2;
const elementoDe = (x) => x?.element ?? x?.[0] ?? x;

/** Pede um texto curto. Devolve o texto ou null (cancelado). */
export async function pedirTexto({ titulo, rotulo, valor = "", ok = T("Comum.Salvar") }) {
  try {
    return await DialogV2().prompt({
      window: { title: titulo },
      content: `<div class="ivm-dialogo"><label>${esc(rotulo)}<input type="text" name="texto" value="${esc(valor)}" autofocus></label></div>`,
      ok: { label: ok, callback: (ev, botao) => String(botao.form.elements.texto.value ?? "") },
      rejectClose: false
    });
  } catch { return null; }
}

/** Confirmação simples (sim/não). */
export async function confirmar(titulo, texto) {
  try { return !!(await DialogV2().confirm({ window: { title: titulo }, content: `<p>${esc(texto)}</p>`, rejectClose: false })); }
  catch { return false; }
}

function camposData(q) {
  const base = q ?? Tempo.agora();
  const p = Tempo.partes(base.td);
  const meses = Tempo.meses(p.ano);
  const temHora = q ? q.min != null : false;
  const mph = Tempo.dia().minPorHora;
  const h = temHora ? Math.floor(q.min / mph) : "", mi = temHora ? Math.round(q.min - h * mph) : "";
  const opcoes = meses.map((m) => `<option value="${m.i}"${m.i === p.mes ? " selected" : ""}>${esc(m.nome)}</option>`).join("");
  return `<fieldset class="ivm-data"><legend><label class="ivm-interruptor"><input type="checkbox" name="temData"${q ? " checked" : ""}> <i class="fa-solid fa-calendar-day"></i> ${esc(T("Dialogo.Quando"))}</label></legend>
    <div class="ivm-linha"><input type="number" name="dia" min="1" value="${p.dia}" title="${esc(T("Dialogo.Dia"))}">
    <select name="mes">${opcoes}</select>
    <input type="number" name="ano" value="${p.ano}" title="${esc(T("Dialogo.Ano"))}"></div>
    <div class="ivm-linha"><span>${esc(T("Dialogo.Hora"))}</span><input type="number" name="hora" min="0" value="${h}" placeholder="--"> : <input type="number" name="minuto" min="0" value="${mi}" placeholder="--">
    <button type="button" data-ivm="agora"><i class="fa-solid fa-clock"></i> ${esc(T("Dialogo.AgoraNoJogo"))}</button></div>
    <p class="ivm-data-texto"></p></fieldset>`;
}

/** Texto amigável da data escolhida ("14 de Flamerule de 1497, 15:00"). */
function textoData(q) {
  if (!q) return T("Aviso.DataInvalida");
  const h = q.min != null ? Tempo.textoHora(q.min) : "";
  return h ? `${Tempo.textoDia(q.td)}, ${h}` : Tempo.textoDia(q.td);
}

/** Preenche os campos de data com o momento atual do jogo. */
function preencherAgora(el) {
  const a = Tempo.agora(), pa = Tempo.partes(a.td), mph = Tempo.dia().minPorHora;
  el.temData.checked = true; el.dia.value = pa.dia; el.mes.value = pa.mes; el.ano.value = pa.ano;
  el.hora.value = Math.floor(a.min / mph); el.minuto.value = a.min % mph;
}

/** Lê os campos de data. silencioso = sem aviso (para a prévia enquanto se digita). */
function lerData(el, silencioso = false) {
  if (!el.temData?.checked) return null;
  const td = Tempo.tdDe(Number(el.ano.value), Number(el.mes.value), Number(el.dia.value));
  if (td == null) { if (!silencioso) ui.notifications?.warn(T("Aviso.DataInvalida")); return silencioso ? null : undefined; }
  const hs = String(el.hora.value ?? "").trim(), ms = String(el.minuto.value ?? "").trim();
  if (hs === "" && ms === "") return { td, min: null };
  const d = Tempo.dia();
  const min = Math.min(d.horas * d.minPorHora - 1, Math.max(0, (Number(hs) || 0) * d.minPorHora + (Number(ms) || 0)));
  return { td, min };
}

/** Editor da pista (nova ou existente). Devolve { titulo, desc, tipo, img, coluna, quando, link? } ou null.
 * A janela mostra à esquerda a pista como vai ficar no mural e atualiza enquanto se digita.
 * Dá para soltar um Ator, Item, Cena ou página do diário nela para preencher nome, imagem e tipo
 * (opcoes.deDocumento recebe o uuid e devolve os dados da pista). */
export async function editarPista(p, { colunas = [], nova = false, fixarColuna = false, deDocumento = null } = {}) {
  const podeEscolher = !!game.user?.can?.("FILES_BROWSE");
  const desc = p.page ? textoPuro(p.page.text?.content) : (p.desc ?? "");
  const colunaDoTipo = (t) => colunas.find((c) => c.id === TIPOS[t]?.coluna)?.id;
  const tipos = Object.entries(TIPOS).map(([t, d]) => `<label class="ivm-tipo" style="--ivm-cor:${d.cor}" data-tooltip="${esc(T(`TipoDica.${t}`))}">`
    + `<input type="radio" name="tipo" value="${t}"${t === p.tipo ? " checked" : ""}><i class="${d.icone}"></i><span>${esc(nomeTipo(t))}</span></label>`).join("");
  const cols = colunas.map((c) => `<option value="${esc(c.id)}"${c.id === p.coluna ? " selected" : ""}>${esc(c.nome)}</option>`).join("");
  const content = `<div class="ivm-dialogo ivm-criar">
    <div class="ivm-tipos" role="radiogroup" aria-label="${esc(T("Dialogo.Tipo"))}">${tipos}</div>
    <div class="ivm-criar-corpo">
      <div class="ivm-criar-lado">
        <div class="ivm-criar-previa" data-tooltip="${esc(T("Dialogo.SolteAqui"))}"></div>
        <div class="ivm-criar-imagem">
          ${podeEscolher ? `<button type="button" data-ivm="imagem"><i class="fa-solid fa-image"></i> ${esc(T("Dialogo.EscolherImagem"))}</button>` : ""}
          <button type="button" data-ivm="sem-imagem" data-tooltip="${esc(T("Dialogo.TirarImagem"))}"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <input type="text" name="img" value="${esc(p.img ?? "")}" placeholder="${esc(T("Dialogo.ImagemDica"))}">
        <input type="hidden" name="link" value="${esc(p.link ?? "")}">
        <p class="ivm-dica"><i class="fa-solid fa-hand-pointer"></i> ${esc(T("Dialogo.DicaSoltar"))}</p>
      </div>
      <div class="ivm-criar-campos">
        <label class="ivm-campo-titulo">${esc(T("Dialogo.Titulo"))}<input type="text" name="titulo" value="${esc(p.titulo ?? "")}" placeholder="${esc(T("Dialogo.TituloDica"))}" autofocus></label>
        <label>${esc(T("Dialogo.Descricao"))}<textarea name="desc" rows="5" placeholder="${esc(T("Dialogo.DescricaoDica"))}">${esc(desc)}</textarea></label>
        ${cols ? `<label>${esc(T("Dialogo.Coluna"))}<select name="coluna">${cols}</select></label>` : ""}
        ${Tempo.ok() ? camposData(p.quando) : ""}
      </div>
    </div>
    ${p.page && p.page.text?.content && /<(img|table|ul|ol|h\d)/i.test(p.page.text.content) ? `<p class="ivm-dica">${esc(T("Dialogo.AvisoFormatacao"))}</p>` : ""}
  </div>`;

  const ligar = (ev, d) => {
    const raiz = elementoDe(d) ?? ev?.target;
    const form = raiz?.querySelector?.("form") ?? raiz?.querySelector?.(".ivm-dialogo")?.closest("form");
    if (!form) return;
    const el = form.elements;
    let colunaMexida = !nova || fixarColuna;
    const previa = form.querySelector(".ivm-criar-previa");
    const desenhar = () => {
      const tipo = form.querySelector("input[name=tipo]:checked")?.value ?? "pessoa";
      const atual = { id: "previa", tipo, titulo: el.titulo.value.trim() || T("Dialogo.SemTitulo"), desc: el.desc.value.trim(), img: el.img.value.trim(), autor: p.autor ?? game.user?.id, link: el.link.value || null, quando: el.temData?.checked ? lerData(el, true) : null };
      previa.innerHTML = pecaMural(atual, { estilo: `--ivm-r:${tipo === "bilhete" ? 2 : -2}deg` });
      form.querySelector("[data-ivm=sem-imagem]").hidden = !atual.img;
      form.querySelector(".ivm-criar-imagem").classList.toggle("ivm-sem-foto", tipo === "bilhete");
      el.img.hidden = tipo === "bilhete";
      form.querySelectorAll(".ivm-tipo").forEach((l) => l.classList.toggle("ivm-ativo", l.querySelector("input").checked));
    };
    const ligarData = () => {
      const fs = form.querySelector("fieldset.ivm-data");
      if (!fs) return;
      const sincronizar = () => { fs.classList.toggle("ivm-desligado", !el.temData.checked); fs.querySelector(".ivm-data-texto").textContent = el.temData.checked ? textoData(lerData(el, true)) : T("Dialogo.SemData"); };
      fs.querySelectorAll("input:not([name=temData]), select").forEach((c) => c.addEventListener("input", () => { el.temData.checked = true; sincronizar(); desenhar(); }));
      el.temData.addEventListener("change", () => { sincronizar(); desenhar(); });
      fs.querySelector("[data-ivm=agora]")?.addEventListener("click", () => { preencherAgora(el); sincronizar(); desenhar(); });
      sincronizar();
    };
    form.querySelectorAll("input[name=tipo]").forEach((r) => r.addEventListener("change", () => {
      if (!colunaMexida && el.coluna) { const c = colunaDoTipo(r.value); if (c) el.coluna.value = c; }
      desenhar();
    }));
    el.coluna?.addEventListener("change", () => { colunaMexida = true; });
    for (const n of ["titulo", "desc", "img"]) el[n].addEventListener("input", desenhar);
    form.querySelector("[data-ivm=imagem]")?.addEventListener("click", () => {
      const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      new FP({ type: "image", current: el.img.value, callback: (cam) => { el.img.value = cam; desenhar(); } }).browse();
    });
    form.querySelector("[data-ivm=sem-imagem]")?.addEventListener("click", () => { el.img.value = ""; desenhar(); });
    // soltar um documento do Foundry (ator, item, cena, página) preenche a pista
    if (deDocumento) {
      form.addEventListener("dragover", (e) => { e.preventDefault(); previa.classList.add("ivm-alvo"); });
      form.addEventListener("dragleave", () => previa.classList.remove("ivm-alvo"));
      form.addEventListener("drop", async (e) => {
        e.preventDefault();
        previa.classList.remove("ivm-alvo");
        let dados = null;
        try { dados = foundry.applications.ux.TextEditor.implementation.getDragEventData(e); } catch { try { dados = JSON.parse(e.dataTransfer.getData("text/plain")); } catch { dados = null; } }
        const r = dados?.uuid ? await deDocumento(dados.uuid) : null;
        if (!r) return ui.notifications?.warn(T("Aviso.NaoViraPista"));
        if (r.titulo) el.titulo.value = r.titulo;
        if (r.img) el.img.value = r.img;
        if (r.desc && !el.desc.value.trim()) el.desc.value = r.desc;
        el.link.value = r.link ?? "";
        const radio = form.querySelector(`input[name=tipo][value="${r.tipo}"]`);
        if (radio) { radio.checked = true; radio.dispatchEvent(new Event("change")); }
        desenhar();
      });
    }
    ligarData();
    desenhar();
  };

  let r;
  try {
    r = await DialogV2().prompt({
      window: { title: nova ? T("Dialogo.NovaPista") : T("Dialogo.EditarPista"), icon: "fa-solid fa-magnifying-glass" },
      position: { width: 640 },
      classes: ["ivm-janela-criar"],
      content,
      render: ligar,
      ok: {
        label: nova ? T("Dialogo.Pregar") : T("Comum.Salvar"),
        icon: nova ? "fa-solid fa-thumbtack" : "fa-solid fa-floppy-disk",
        callback: (ev, botao) => {
          const el = botao.form.elements;
          const tipo = botao.form.querySelector("input[name=tipo]:checked")?.value ?? p.tipo ?? "pessoa";
          const out = { titulo: el.titulo.value, desc: el.desc.value, tipo, img: tipo === "bilhete" ? "" : el.img.value.trim() };
          if (el.link.value) out.link = el.link.value;
          if (el.coluna) out.coluna = el.coluna.value;
          if (el.temData) { const q = lerData(el); if (q !== undefined) out.quando = q; }
          return out;
        }
      },
      rejectClose: false
    });
  } catch { return null; }
  return r ?? null;
}

/** Só a data (linha do tempo). Devolve { quando } ou null. */
export async function editarData(p) {
  if (!Tempo.ok()) { ui.notifications?.warn(T("Aviso.SemCalendario")); return null; }
  try {
    return await DialogV2().prompt({
      window: { title: T("Dialogo.QuandoAconteceu", { nome: p.titulo }) },
      content: `<div class="ivm-dialogo">${camposData(p.quando ?? null).replace('name="temData"', 'name="temData" checked')}</div>`,
      render: (ev, d) => {
        const form = (elementoDe(d) ?? ev?.target)?.querySelector?.("form");
        if (!form) return;
        const el = form.elements, fs = form.querySelector("fieldset.ivm-data");
        const sinc = () => { fs.querySelector(".ivm-data-texto").textContent = textoData(lerData(el, true)); };
        fs.querySelectorAll("input:not([name=temData]), select").forEach((c) => c.addEventListener("input", sinc));
        form.querySelector("[data-ivm=agora]")?.addEventListener("click", () => { preencherAgora(el); sinc(); });
        sinc();
      },
      ok: { label: T("Comum.Salvar"), callback: (ev, botao) => { const q = lerData(botao.form.elements); return q === undefined ? null : { quando: q }; } },
      rejectClose: false
    });
  } catch { return null; }
}

/** Coluna: nome e cor. Devolve { nome, cor } ou null. */
export async function editarColuna(c = { nome: "", cor: "#6b5a35" }, titulo = T("Coluna.Editar")) {
  try {
    return await DialogV2().prompt({
      window: { title: titulo },
      content: `<div class="ivm-dialogo"><label>${esc(T("Coluna.Nome"))}<input type="text" name="nome" value="${esc(c.nome)}" autofocus></label><label>${esc(T("Coluna.Cor"))}<input type="color" name="cor" value="${esc(c.cor)}"></label></div>`,
      ok: { label: T("Comum.Salvar"), callback: (ev, botao) => ({ nome: botao.form.elements.nome.value, cor: botao.form.elements.cor.value }) },
      rejectClose: false
    });
  } catch { return null; }
}

/** Caso: nome e quem vê. jogadores = [{ id, name, color }]. Devolve { nome, acesso } ou null. */
export async function editarCaso({ titulo, nome = "", acesso = { modo: "todos", jogadores: [] }, jogadores = [], ok = T("Comum.Salvar") }) {
  const marcado = (m) => (acesso.modo === m ? " checked" : "");
  const lista = jogadores.map((u) => `<label class="ivm-jogador"><input type="checkbox" name="jogador" value="${esc(u.id)}"${acesso.modo === "todos" || acesso.jogadores.includes(u.id) ? " checked" : ""}> <span class="ivm-autor" style="background:${esc(u.color?.css ?? u.color ?? "#777")}">${esc((u.name ?? "?").charAt(0).toUpperCase())}</span> ${esc(u.name)}</label>`).join("");
  const content = `<div class="ivm-dialogo">
    <label>${esc(T("Caso.Nome"))}<input type="text" name="nome" value="${esc(nome)}" autofocus></label>
    <fieldset class="ivm-acesso-campos"><legend>${esc(T("Acesso.QuemVe"))}</legend>
      <label class="ivm-opcao"><input type="radio" name="modo" value="todos"${marcado("todos")}> <i class="fa-solid fa-users"></i> ${esc(T("Acesso.Todos"))}<small>${esc(T("Acesso.TodosDica"))}</small></label>
      <label class="ivm-opcao"><input type="radio" name="modo" value="mestre"${marcado("mestre")}> <i class="fa-solid fa-user-lock"></i> ${esc(T("Acesso.SoMestre"))}<small>${esc(T("Acesso.SoMestreDica"))}</small></label>
      <label class="ivm-opcao"><input type="radio" name="modo" value="alguns"${marcado("alguns")}> <i class="fa-solid fa-user-check"></i> ${esc(T("Acesso.Alguns"))}<small>${esc(T("Acesso.AlgunsDica"))}</small></label>
      <div class="ivm-jogadores">${lista || `<p class="ivm-dica">${esc(T("Acesso.SemJogadores"))}</p>`}</div>
    </fieldset></div>`;
  const ligar = (ev, d) => {
    const form = (elementoDe(d) ?? ev?.target)?.querySelector?.("form");
    if (!form) return;
    const atualizar = () => {
      const modo = form.querySelector("input[name=modo]:checked")?.value;
      form.querySelector(".ivm-jogadores")?.classList.toggle("ivm-desligado", modo !== "alguns");
      form.querySelectorAll("input[name=jogador]").forEach((c) => { c.disabled = modo !== "alguns"; });
    };
    form.querySelectorAll("input[name=modo]").forEach((r) => r.addEventListener("change", atualizar));
    atualizar();
  };
  try {
    return await DialogV2().prompt({
      window: { title: titulo, icon: "fa-solid fa-folder-tree" },
      position: { width: 440 },
      content, render: ligar,
      ok: {
        label: ok,
        callback: (ev, botao) => {
          const f = botao.form;
          const modo = f.querySelector("input[name=modo]:checked")?.value ?? "todos";
          const ids = [...f.querySelectorAll("input[name=jogador]:checked")].map((c) => c.value);
          return { nome: f.elements.nome.value, acesso: modo === "alguns" ? { modo: ids.length ? "alguns" : "mestre", jogadores: ids } : { modo, jogadores: [] } };
        }
      },
      rejectClose: false
    });
  } catch { return null; }
}
