/* Investigação da Mesa — HTML das três vistas (mural, linha do tempo e colunas).
 * Só monta texto HTML a partir dos dados lidos em dados.js; os ouvintes ficam em janela.js.
 * Separado para dar para testar e gerar prévias sem o Foundry. */
import { T, TIPOS, corAlfinete, esc, inclinacao, nomeTipo } from "./nucleo.js";
import { Tempo } from "./tempo.js";

/* Silhuetas para pistas sem imagem (uma por tipo). */
const SILHUETA = {
  pessoa: `<svg viewBox="0 0 100 80" aria-hidden="true"><circle cx="50" cy="30" r="16" fill="#1d1a17" opacity=".85"/><path d="M18 80c2-20 16-30 32-30s30 10 32 30z" fill="#1d1a17" opacity=".85"/></svg>`,
  local: `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M15 80V40l20-14 20 14v40z" fill="#1d1a17" opacity=".8"/><path d="M55 80V22l16-12 16 12v58z" fill="#1d1a17" opacity=".65"/><rect x="29" y="58" width="12" height="22" fill="#e9d9b0" opacity=".5"/><rect x="66" y="30" width="8" height="10" fill="#f5d36b"/></svg>`,
  objeto: `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M50 6l6 44h-12z" fill="#cfd4da"/><rect x="38" y="50" width="24" height="5" rx="2" fill="#7a5a2b"/><rect x="46" y="55" width="8" height="18" fill="#4a3519"/><circle cx="50" cy="76" r="4" fill="#b8902f"/></svg>`,
  documento: `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M28 8h38l10 10v58H28z" fill="#efe3c4"/><path d="M60 8l-6 8 8 6-4 8 10 4V18L66 8z" fill="#2a1d12" opacity=".6"/><g stroke="#6b5a45" stroke-width="2"><line x1="34" y1="26" x2="58" y2="26"/><line x1="34" y1="34" x2="66" y2="34"/><line x1="34" y1="42" x2="62" y2="42"/><line x1="34" y1="50" x2="66" y2="50"/><line x1="34" y1="58" x2="50" y2="58"/></g></svg>`,
  evento: `<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M50 10c-14 0-22 12-22 26v14l-6 10h56l-6-10V36c0-14-8-26-22-26z" fill="#b8902f"/><circle cx="50" cy="66" r="6" fill="#7a5a2b"/></svg>`
};

/** Tamanho das peças do mural (o alfinete fica no meio do topo). */
export const PECA = { foto: { w: 150, pinoY: 10 }, bilhete: { w: 175, pinoY: 8 } };
export const pino = (p) => { const k = p.tipo === "bilhete" ? PECA.bilhete : PECA.foto; return { x: p.x + k.w / 2, y: p.y + k.pinoY }; };

const curto = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Bolinha com a inicial e a cor de quem colocou a pista. */
export function bolinha(idUsuario, classe = "") {
  const u = game.users?.get?.(idUsuario);
  if (!u) return "";
  return `<span class="ivm-autor ${classe}" style="background:${esc(u.color?.css ?? u.color ?? "#777")}" data-tooltip="${esc(T("Pista.ColocadaPor", { nome: u.name }))}">${esc((u.name ?? "?").trim().charAt(0).toUpperCase())}</span>`;
}

function imagem(p, classe) {
  const tipo = TIPOS[p.tipo];
  const dentro = p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" draggable="false">` : (SILHUETA[p.tipo] ?? "");
  return `<div class="${classe}${p.img ? " ivm-com-imagem" : ""}" style="background:${tipo.fundo}">${dentro}</div>`;
}
const etiqueta = (p) => `<span class="ivm-etiqueta" style="background:${TIPOS[p.tipo].cor}">${esc(nomeTipo(p.tipo))}</span>`;
/** Botão "enviar ao grupo" (só no painel pessoal, quando o grupo aceita pistas). m.envio = { painel, rotulo } */
function botaoEnviar(p, envio) {
  if (!envio) return "";
  const ja = p.enviada;
  return `<button type="button" class="ivm-enviar${ja ? " ivm-ja-enviada" : ""}" data-acao="enviar" data-pista="${p.id}" data-tooltip="${esc(ja ? T("Envio.JaEsta") : envio.dica ?? T("Envio.Enviar"))}"><i class="fa-solid ${ja ? "fa-check" : envio.icone ?? "fa-share-from-square"}"></i></button>`;
}
const iconeLink = (p) => (p.link ? `<i class="fa-solid fa-link ivm-tem-link" data-tooltip="${esc(T("Pista.TemLink"))}"></i>` : "");

/* ---------------- mural ---------------- */

/** Uma peça do mural (foto ou bilhete). Também usada na prévia da janela de criar pista. */
export function pecaMural(p, { sel = "", envio = null, estilo = "" } = {}) {
  if (p.tipo === "bilhete") {
    return `<div class="ivm-peca ivm-bilhete${sel}" data-pista="${p.id}" style="${estilo}">`
      + `<div class="ivm-bilhete-texto"><b>${esc(p.titulo)}</b>${p.desc ? ` ${esc(curto(p.desc, 140))}` : ""}</div>${botaoEnviar(p, envio)}${bolinha(p.autor, "ivm-autor-canto")}</div>`;
  }
  return `<div class="ivm-peca ivm-foto${sel}" data-pista="${p.id}" style="${estilo}">`
    + `${imagem(p, "ivm-foto-imagem")}<h4>${esc(p.titulo)}${iconeLink(p)}</h4>${p.desc ? `<p>${esc(curto(p.desc, 110))}</p>` : ""}`
    + `<div class="ivm-rodape">${etiqueta(p)}${p.quando ? `<i class="fa-solid fa-clock ivm-tem-data" data-tooltip="${esc(Tempo.textoDia(p.quando.td))} ${esc(Tempo.textoHora(p.quando.min))}"></i>` : ""}</div>${botaoEnviar(p, envio)}${bolinha(p.autor, "ivm-autor-canto")}</div>`;
}

export function htmlMural(m) {
  const { pistas, fios, zoom = 1, selecionada, envio } = m;
  const largura = Math.max(2400, ...pistas.map((p) => p.x + 500));
  const altura = Math.max(1500, ...pistas.map((p) => p.y + 450));
  const porId = new Map(pistas.map((p) => [p.id, p]));
  // duas camadas: a de toque fica embaixo das fotos (clicar numa foto nunca pega o fio),
  // a de desenho fica por cima (o fio aparece cruzando as fotos, como num mural de verdade)
  let toque = `<svg class="ivm-fios-toque" width="${largura}" height="${altura}">`;
  let svg = `<svg class="ivm-fios" width="${largura}" height="${altura}">`;
  for (const f of fios) {
    const a = pino(porId.get(f.a)), b = pino(porId.get(f.b));
    const linha = (cls) => `<line class="${cls}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
    toque += `<g class="ivm-fio" data-fio="${f.id}">${linha("ivm-fio-toque")}`;
    svg += `<g class="ivm-fio-desenho" data-fio="${f.id}">${linha("ivm-fio-linha")}`;
    if (f.rotulo) {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, w = Math.min(220, f.rotulo.length * 6.2 + 14);
      toque += `<rect class="ivm-fio-caixa-toque" x="${mx - w / 2}" y="${my - 9}" width="${w}" height="18"/>`;
      svg += `<rect class="ivm-fio-caixa" x="${mx - w / 2}" y="${my - 9}" width="${w}" height="18" rx="3"/><text class="ivm-fio-texto" x="${mx}" y="${my + 4}" text-anchor="middle">${esc(curto(f.rotulo, 34))}</text>`;
    }
    toque += `</g>`;
    svg += `</g>`;
  }
  toque += `</svg>`;
  svg += `<line class="ivm-fio-novo" x1="0" y1="0" x2="0" y2="0" style="display:none"/></svg>`;

  let pecas = "", pinos = "";
  for (const p of pistas) {
    const r = inclinacao(p.id), sel = p.id === selecionada ? " ivm-selecionada" : "";
    pecas += pecaMural(p, { sel, envio, estilo: `left:${p.x}px;top:${p.y}px;--ivm-r:${r}deg` });
    const pn = pino(p);
    pinos += `<span class="ivm-alfinete" data-alfinete="${p.id}" style="left:${pn.x - 8}px;top:${pn.y - 8}px;background:${corAlfinete(p.id)}" data-tooltip="${esc(T("Mural.PuxarFio"))}"></span>`;
  }
  const vazio = pistas.length ? "" : `<div class="ivm-vazio-mural">${esc(T("Mural.Vazio"))}</div>`;
  return `<div class="ivm-mural"><div class="ivm-rolagem"><div class="ivm-quadro" style="width:${largura}px;height:${altura}px;transform:scale(${zoom})">${toque}${pecas}${svg}${pinos}</div></div>${vazio}`
    + `<div class="ivm-zoom"><button type="button" data-acao="zoom-menos" data-tooltip="${esc(T("Mural.Afastar"))}"><i class="fa-solid fa-magnifying-glass-minus"></i></button><span>${Math.round(zoom * 100)}%</span><button type="button" data-acao="zoom-mais" data-tooltip="${esc(T("Mural.Aproximar"))}"><i class="fa-solid fa-magnifying-glass-plus"></i></button></div></div>`;
}

/* ---------------- cartão pequeno (linha do tempo e colunas) ---------------- */

export function cartao(p, { ligacoes = [], arrastavel = false, mostrarHora = false, envio = null } = {}) {
  if (p.tipo === "bilhete") {
    return `<div class="ivm-cartao ivm-cartao-bilhete" data-pista="${p.id}"${arrastavel ? ` draggable="true"` : ""}><b>${esc(p.titulo)}</b>${p.desc ? `<span>${esc(curto(p.desc, 160))}</span>` : ""}${botaoEnviar(p, envio)}${bolinha(p.autor, "ivm-autor-canto")}</div>`;
  }
  const hora = mostrarHora && p.quando ? Tempo.textoHora(p.quando.min) : "";
  const chips = ligacoes.length ? `<div class="ivm-chips">${ligacoes.slice(0, 4).map((l) => `<span class="ivm-chip" data-ir="${l.id}"><i class="fa-solid fa-link"></i> ${esc(curto(l.titulo, 20))}</span>`).join("")}</div>` : "";
  return `<div class="ivm-cartao" data-pista="${p.id}"${arrastavel ? ` draggable="true"` : ""}>`
    + `${imagem(p, "ivm-cartao-imagem")}<div class="ivm-cartao-corpo"><h5>${esc(p.titulo)}${iconeLink(p)}</h5>${p.desc ? `<p>${esc(curto(p.desc, 120))}</p>` : ""}`
    + `<div class="ivm-rodape">${etiqueta(p)}${hora ? `<span class="ivm-quando">${esc(hora)}</span>` : ""}</div>${chips}</div>${botaoEnviar(p, envio)}${bolinha(p.autor, "ivm-autor-canto")}</div>`;
}

/** Pistas ligadas por fio a cada pista: Map(id → [pista]) */
export function ligacoesPorPista(pistas, fios) {
  const porId = new Map(pistas.map((p) => [p.id, p]));
  const mapa = new Map();
  for (const f of fios) {
    const a = porId.get(f.a), b = porId.get(f.b);
    if (!a || !b) continue;
    (mapa.get(a.id) ?? mapa.set(a.id, []).get(a.id)).push(b);
    (mapa.get(b.id) ?? mapa.set(b.id, []).get(b.id)).push(a);
  }
  return mapa;
}

/* ---------------- linha do tempo ---------------- */

/** Agrupa as pistas com data por dia, em ordem, e põe o marcador "hoje no jogo" no lugar certo. */
export function diasDaLinha(pistas, agora) {
  const comData = pistas.filter((p) => p.quando).sort((a, b) => Tempo.ordem(a.quando) - Tempo.ordem(b.quando));
  const dias = [];
  let hojeFeito = !agora;
  const porTd = new Map();
  for (const p of comData) {
    if (!hojeFeito && Tempo.ordem(agora) < Tempo.ordem(p.quando)) { colocarHoje(); }
    let d = porTd.get(p.quando.td);
    if (!d) { d = { td: p.quando.td, itens: [] }; porTd.set(d.td, d); dias.push(d); }
    d.itens.push({ pista: p });
  }
  if (!hojeFeito) colocarHoje();
  return dias;
  function colocarHoje() {
    hojeFeito = true;
    let d = porTd.get(agora.td);
    if (!d) { d = { td: agora.td, itens: [] }; porTd.set(d.td, d); dias.push(d); }
    d.itens.push({ hoje: true, min: agora.min });
  }
}

export function htmlLinhaDoTempo(m) {
  const { pistas, agora, envio } = m;
  const dias = diasDaLinha(pistas, agora);
  let lado = 0, trilha = "";
  for (const d of dias) {
    trilha += `<section class="ivm-dia"><header>${esc(Tempo.textoDia(d.td))}</header><div class="ivm-marcos">`;
    for (const it of d.itens) {
      if (it.hoje) {
        trilha += `<div class="ivm-marco ivm-hoje"><div class="ivm-lugar"></div><div class="ivm-eixo"><span>${esc(T("Tempo.HojeNoJogo"))}</span></div><div class="ivm-lugar"></div></div>`;
        continue;
      }
      const p = it.pista, cima = lado++ % 2 === 0;
      const c = cartao(p, { mostrarHora: false, envio });
      const hora = Tempo.textoHora(p.quando.min) || T("Tempo.SemHora");
      trilha += `<div class="ivm-marco ${cima ? "ivm-cima" : "ivm-baixo"}"><div class="ivm-lugar">${cima ? c : ""}</div><div class="ivm-eixo"><span>${esc(hora)}</span></div><div class="ivm-lugar">${cima ? "" : c}</div></div>`;
    }
    trilha += `</div></section>`;
  }
  const semData = pistas.filter((p) => !p.quando);
  const vazio = pistas.some((p) => p.quando) ? "" : `<div class="ivm-vazio-tempo">${esc(T("Tempo.Vazio"))}</div>`;
  return `<div class="ivm-tempo"><div class="ivm-trilha-rolagem">${vazio}<div class="ivm-trilha">${trilha}</div></div>`
    + `<aside class="ivm-sem-data"><h3>${esc(T("Tempo.SemData"))}</h3>${semData.map((p) => cartao(p, { envio })).join("")}<p class="ivm-dica">${esc(T("Tempo.Dica"))}</p></aside></div>`;
}

/* ---------------- colunas ---------------- */

export function htmlColunas(m) {
  const { pistas, fios, colunas, editavel, envio } = m;
  const lig = ligacoesPorPista(pistas, fios);
  let h = `<div class="ivm-colunas">`;
  for (const c of colunas) {
    const lista = pistas.filter((p) => p.coluna === c.id);
    h += `<div class="ivm-coluna" data-coluna="${esc(c.id)}"><h3 style="border-color:${esc(c.cor)}"><span class="ivm-coluna-nome">${esc(c.nome)}</span><span class="ivm-conta">${lista.length}</span>`
      + (editavel ? `<button type="button" class="ivm-coluna-menu" data-acao="menu-coluna" data-coluna="${esc(c.id)}"><i class="fa-solid fa-ellipsis-vertical"></i></button>` : "")
      + `</h3><div class="ivm-lista" data-coluna="${esc(c.id)}">${lista.map((p) => cartao(p, { ligacoes: lig.get(p.id) ?? [], arrastavel: editavel, mostrarHora: true, envio })).join("")}</div>`
      + (editavel ? `<button type="button" class="ivm-mais" data-acao="nova-pista" data-coluna="${esc(c.id)}">+ ${esc(T("Barra.Pista"))}</button>` : "")
      + `</div>`;
  }
  if (editavel) h += `<button type="button" class="ivm-nova-coluna" data-acao="nova-coluna">+ ${esc(T("Coluna.Nova"))}</button>`;
  return `${h}</div>`;
}
