/* Investigação da Mesa — diálogos nativos (DialogV2): pista, nome de caso, rótulo de fio, coluna. */
import { T, TIPOS, esc, nomeTipo, textoPuro } from "./nucleo.js";
import { Tempo } from "./tempo.js";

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
  return `<fieldset class="ivm-data"><legend><label><input type="checkbox" name="temData"${q ? " checked" : ""}> ${esc(T("Dialogo.Quando"))}</label></legend>
    <div class="ivm-linha"><input type="number" name="dia" min="1" value="${p.dia}" title="${esc(T("Dialogo.Dia"))}">
    <select name="mes">${opcoes}</select>
    <input type="number" name="ano" value="${p.ano}" title="${esc(T("Dialogo.Ano"))}"></div>
    <div class="ivm-linha"><span>${esc(T("Dialogo.Hora"))}</span><input type="number" name="hora" min="0" value="${h}" placeholder="--"> : <input type="number" name="minuto" min="0" value="${mi}" placeholder="--">
    <button type="button" data-ivm="agora"><i class="fa-solid fa-clock"></i> ${esc(T("Dialogo.AgoraNoJogo"))}</button></div></fieldset>`;
}

function lerData(el) {
  if (!el.temData?.checked) return null;
  const td = Tempo.tdDe(Number(el.ano.value), Number(el.mes.value), Number(el.dia.value));
  if (td == null) { ui.notifications?.warn(T("Aviso.DataInvalida")); return undefined; }
  const hs = String(el.hora.value ?? "").trim(), ms = String(el.minuto.value ?? "").trim();
  if (hs === "" && ms === "") return { td, min: null };
  const d = Tempo.dia();
  const min = Math.min(d.horas * d.minPorHora - 1, Math.max(0, (Number(hs) || 0) * d.minPorHora + (Number(ms) || 0)));
  return { td, min };
}

/** Editor da pista (nova ou existente). Devolve { titulo, desc, tipo, img, coluna, quando } ou null. */
export async function editarPista(p, { colunas = [], nova = false } = {}) {
  const tipos = Object.keys(TIPOS).map((t) => `<option value="${t}"${t === p.tipo ? " selected" : ""}>${esc(nomeTipo(t))}</option>`).join("");
  const cols = colunas.map((c) => `<option value="${esc(c.id)}"${c.id === p.coluna ? " selected" : ""}>${esc(c.nome)}</option>`).join("");
  const podeEscolher = !!game.user?.can?.("FILES_BROWSE");
  const desc = p.page ? textoPuro(p.page.text?.content) : (p.desc ?? "");
  const content = `<div class="ivm-dialogo">
    <label>${esc(T("Dialogo.Titulo"))}<input type="text" name="titulo" value="${esc(p.titulo ?? "")}" autofocus></label>
    <div class="ivm-linha"><label>${esc(T("Dialogo.Tipo"))}<select name="tipo">${tipos}</select></label>
    ${cols ? `<label>${esc(T("Dialogo.Coluna"))}<select name="coluna">${cols}</select></label>` : ""}</div>
    <label>${esc(T("Dialogo.Descricao"))}<textarea name="desc" rows="4">${esc(desc)}</textarea></label>
    <label>${esc(T("Dialogo.Imagem"))}<span class="ivm-linha"><input type="text" name="img" value="${esc(p.img ?? "")}" placeholder="${esc(T("Dialogo.ImagemDica"))}">
    ${podeEscolher ? `<button type="button" data-ivm="imagem" data-tooltip="${esc(T("Dialogo.EscolherImagem"))}"><i class="fa-solid fa-file-image"></i></button>` : ""}</span></label>
    ${Tempo.ok() ? camposData(p.quando) : ""}
    ${p.page && p.page.text?.content && /<(img|table|ul|ol|h\d)/i.test(p.page.text.content) ? `<p class="ivm-dica">${esc(T("Dialogo.AvisoFormatacao"))}</p>` : ""}
  </div>`;
  const ligar = (ev, d) => {
    const raiz = elementoDe(d) ?? ev?.target;
    const form = raiz?.querySelector?.("form") ?? raiz?.querySelector?.(".ivm-dialogo")?.closest("form");
    if (!form) return;
    form.querySelector("[data-ivm=imagem]")?.addEventListener("click", () => {
      const FP = foundry.applications.apps?.FilePicker?.implementation ?? globalThis.FilePicker;
      new FP({ type: "image", current: form.elements.img.value, callback: (cam) => { form.elements.img.value = cam; } }).browse();
    });
    form.querySelector("[data-ivm=agora]")?.addEventListener("click", () => {
      const a = Tempo.agora(), pa = Tempo.partes(a.td), mph = Tempo.dia().minPorHora;
      const el = form.elements;
      el.temData.checked = true; el.dia.value = pa.dia; el.mes.value = pa.mes; el.ano.value = pa.ano;
      el.hora.value = Math.floor(a.min / mph); el.minuto.value = a.min % mph;
    });
  };
  let r;
  try {
    r = await DialogV2().prompt({
      window: { title: nova ? T("Dialogo.NovaPista") : T("Dialogo.EditarPista"), icon: "fa-solid fa-magnifying-glass" },
      position: { width: 460 },
      content,
      render: ligar,
      ok: {
        label: T("Comum.Salvar"),
        callback: (ev, botao) => {
          const el = botao.form.elements;
          const out = { titulo: el.titulo.value, desc: el.desc.value, tipo: el.tipo.value, img: el.img.value.trim() };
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
        form?.querySelector("[data-ivm=agora]")?.addEventListener("click", () => {
          const a = Tempo.agora(), pa = Tempo.partes(a.td), mph = Tempo.dia().minPorHora, el = form.elements;
          el.temData.checked = true; el.dia.value = pa.dia; el.mes.value = pa.mes; el.ano.value = pa.ano;
          el.hora.value = Math.floor(a.min / mph); el.minuto.value = a.min % mph;
        });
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
