/* Foundry simulado (Node) para os testes e as prévias da Investigação da Mesa.
 * Não é o Foundry: imita só o que o módulo usa (documentos com flags e update por caminho, permissões,
 * páginas de diário, usuários, idioma e um calendário simples de 12 meses de 30 dias). */

const PLANO = (v) => v && typeof v === "object" && !Array.isArray(v);
const clone = (o) => (o === undefined ? o : JSON.parse(JSON.stringify(o)));
function getProp(o, cam) { return String(cam).split(".").reduce((c, k) => (c == null ? undefined : c[k]), o); }
function setProp(o, cam, v) {
  const ps = String(cam).split("."); const ult = ps.pop(); let c = o;
  for (const p of ps) { if (!PLANO(c[p])) c[p] = {}; c = c[p]; }
  if (ult.startsWith("-=")) delete c[ult.slice(2)]; else c[ult] = PLANO(v) && PLANO(c[ult]) ? mesclar(c[ult], v) : clone(v);
}
function mesclar(a, b) { for (const [k, v] of Object.entries(b)) setProp(a, k, v); return a; }

let seq = 0;
const novoId = () => `id${String(++seq).padStart(6, "0")}xxxxxxx`.slice(0, 16);

const ganchos = {};
export const Hooks = {
  on(n, f) { (ganchos[n] ??= []).push(f); }, once(n, f) { this.on(n, f); },
  callAll(n, ...a) { for (const f of ganchos[n] ?? []) f(...a); }
};

class Colecao extends Map {
  [Symbol.iterator]() { return this.values(); }
  get contents() { return [...this.values()]; }
  filter(f) { return this.contents.filter(f); } find(f) { return this.contents.find(f); } some(f) { return this.contents.some(f); }
}

class Doc {
  static documentName = "Doc";
  constructor(d = {}, parent = null) { this.parent = parent; this._source = { flags: {}, ownership: { default: 0 }, ...clone(d) }; this._source._id ??= novoId(); this._ler(); }
  _ler() { Object.assign(this, clone(this._source)); this.id = this._source._id; }
  get documentName() { return this.constructor.documentName; }
  get uuid() { return this.parent ? `${this.parent.uuid}.${this.documentName}.${this.id}` : `${this.documentName}.${this.id}`; }
  getFlag(e, k) { return getProp(this._source.flags?.[e] ?? {}, k); }
  async setFlag(e, k, v) { return this.update({ [`flags.${e}.${k}`]: v }); }
  async unsetFlag(e, k) { const i = k.lastIndexOf("."); return this.update({ [`flags.${e}.${i < 0 ? "" : `${k.slice(0, i)}.`}-=${k.slice(i + 1)}`]: null }); }
  testUserPermission(u, nivel) {
    if (u?.isGM) return true;
    const n = typeof nivel === "string" ? { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 }[nivel] : nivel;
    const own = (this.parent ?? this)._source.ownership ?? {};
    return (own[u?.id] ?? own.default ?? 0) >= n;   // como o Foundry: o nível do usuário, se houver, vale antes do padrão
  }
  get isOwner() { return this.testUserPermission(game.user, "OWNER"); }
  async update(m) { for (const [k, v] of Object.entries(m)) setProp(this._source, k, v); this._ler(); Hooks.callAll(`update${this.documentName}`, this, m); return this; }
}

export class JournalEntryPage extends Doc {
  static documentName = "JournalEntryPage";
  async delete() { this.parent.pages.delete(this.id); Hooks.callAll("deleteJournalEntryPage", this); }
}
export class JournalEntry extends Doc {
  static documentName = "JournalEntry";
  constructor(d = {}) { const { pages = [], ...r } = d; super(r); this.pages = new Colecao(); for (const p of pages) { const pg = new JournalEntryPage(p, this); this.pages.set(pg.id, pg); } }
  _ler() { super._ler(); this.folder = this._source.folder ? game.folders.get(this._source.folder) ?? null : null; }
  get sheet() { return { render() {} }; }
  async createEmbeddedDocuments(n, lista) { return lista.map((d) => { const pg = new JournalEntryPage(d, this); this.pages.set(pg.id, pg); Hooks.callAll("createJournalEntryPage", pg); return pg; }); }
  async updateEmbeddedDocuments(n, lista) { const out = []; for (const { _id, ...m } of lista) { const pg = this.pages.get(_id); if (pg) out.push(await pg.update(m)); } return out; }
  static async create(d) { const j = new this(d); game.journal.set(j.id, j); Hooks.callAll("createJournalEntry", j); return j; }
  static async createDocuments(lista) { const out = []; for (const d of lista) out.push(await this.create(d)); return out; }
  static async deleteDocuments(ids) { for (const id of ids) game.journal.delete(id); }
  async delete() { game.journal.delete(this.id); Hooks.callAll("deleteJournalEntry", this); }
}
export class Folder extends Doc {
  static documentName = "Folder";
  static async create(d) { const f = new this(d); game.folders.set(f.id, f); return f; }
  async delete() { game.folders.delete(this.id); }
}
class User extends Doc {
  static documentName = "User";
  get isGM() { return (this._source.role ?? 1) >= 4; }
  get isSelf() { return game.user === this; }
  can() { return true; }
}

/** Calendário simples: 12 meses de 30 dias, ano zero = 1492. */
const MESES = ["Martelo", "Inverno Rigoroso", "Ocaso", "Chuvas", "Florescer", "Verão", "Flamerule", "Eleasis", "Eleint", "Marpenoth", "Uktar", "Nightal"];
const calendario = {
  days: { hoursPerDay: 24, minutesPerHour: 60, secondsPerMinute: 60 },
  years: { yearZero: 1492 },
  months: { values: MESES.map((n) => ({ name: n, days: 30 })) },
  timeToComponents(t) { const d = Math.floor(t / 86400); return { year: Math.floor(d / 360), month: Math.floor((d % 360) / 30), dayOfMonth: d % 30, hour: Math.floor((t % 86400) / 3600), minute: Math.floor((t % 3600) / 60) }; },
  componentsToTime(c) { return ((c.year * 360 + c.day) * 86400) + (c.hour ?? 0) * 3600 + (c.minute ?? 0) * 60; }
};

/** Monta um mundo vazio com Mestre e jogadores. idioma: "pt-BR" | "en". */
export function criarMundo({ idioma = "pt-BR", textos = {}, jogadores = [["Lia", "#2e86c1"], ["Bruno", "#27ae60"]] } = {}) {
  seq = 0;
  const users = new Colecao();
  const mestre = new User({ name: "Mestre", role: 4, color: "#8e44ad" });
  users.set(mestre.id, mestre);
  for (const [n, c] of jogadores) { const u = new User({ name: n, role: 1, color: c }); users.set(u.id, u); }
  globalThis.Hooks = Hooks;
  globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 }, JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1 } };
  globalThis.CONFIG = { JournalEntry: { documentClass: JournalEntry }, Folder: { documentClass: Folder } };
  globalThis.ui = { notifications: { info() {}, warn() {} } };
  globalThis.game = {
    user: mestre, users, journal: new Colecao(), folders: new Colecao(),
    i18n: { lang: idioma, has: (k) => getProp(textos, k) !== undefined, localize: (k) => getProp(textos, k) ?? k },
    time: { worldTime: 0, calendar: calendario },
    modules: new Map(), settings: { get: () => true }, socket: { emit() {}, on() {} }
  };
  const instancias = new Map();
  class ApplicationV2 {
    constructor() { this.rendered = false; this.element = null; }
    async render() {
      const id = this.constructor.DEFAULT_OPTIONS?.id;
      instancias.set(id, this);
      if (!this.element) { this.element = globalThis.document?.getElementById?.(id) ?? null; }
      const html = await this._renderHTML();
      if (this.element) this._replaceHTML(html, this.element.querySelector(".window-content") ?? this.element);
      this.rendered = true; this._html = html; return this;
    }
  }
  globalThis.foundry = { utils: { randomID: novoId }, applications: { api: { ApplicationV2, DialogV2: class {} }, instances: instancias } };
  return { mestre, jogadores: users.filter((u) => !u.isGM) };
}
export const comoUsuario = (u) => { game.user = u; };
