/* Investigação da Mesa — datas da linha do tempo.
 * Uma pista guarda "quando" como { td, min }: td = número do dia desde o tempo zero do mundo
 * (o mesmo que o Calendário da Mesa usa) e min = minutos desde a meia-noite (ou null, se só o dia importa).
 * Com o Calendário da Mesa ativo, os nomes de meses e os textos de data vêm dele; sem ele, do calendário
 * nativo do Foundry (game.time.calendar). */
import { T, avisoUmaVez } from "./nucleo.js";

const calApi = () => {
  const m = game.modules?.get?.("calendario-mesa");
  return m?.active && m.api?.datas?.tdDe ? m.api.datas : null;
};

export const Tempo = {
  cal() { return game.time?.calendar ?? null; },
  ok() { if (calApi()) return true; const c = this.cal(); return !!(c?.timeToComponents && c?.months?.values?.length); },
  dia() {
    const d = this.cal()?.days ?? {};
    return { horas: Number(d.hoursPerDay) || 24, minPorHora: Number(d.minutesPerHour) || 60, segPorMin: Number(d.secondsPerMinute) || 60 };
  },
  segDia() { const d = this.dia(); return d.horas * d.minPorHora * d.segPorMin; },
  minDia() { const d = this.dia(); return d.horas * d.minPorHora; },
  /** Agora no jogo: { td, min }. */
  agora() {
    const wt = Number(game.time?.worldTime ?? 0);
    const seg = this.segDia();
    const td = Math.floor(wt / seg);
    return { td, min: Math.floor((wt - td * seg) / this.dia().segPorMin) };
  },
  deslocAno() { return Number(this.cal()?.years?.yearZero) || 0; },
  /** { dia (1..), mes (0..), ano (mostrado) } */
  partes(td) {
    const d = calApi();
    if (d) { const p = d.partes(td); return { dia: p.dia, mes: p.mes, ano: p.ano, texto: p.textoCurto }; }
    if (!this.ok()) return { dia: td + 1, mes: 0, ano: 0, texto: T("Tempo.DiaN", { n: td + 1 }) };
    const c = this.cal().timeToComponents(Math.trunc(td) * this.segDia());
    const ano = c.year + this.deslocAno();
    const nomeMes = this.meses(ano)[c.month]?.nome ?? "?";
    return { dia: c.dayOfMonth + 1, mes: c.month, ano, texto: T("Tempo.DiaDeMesDeAno", { dia: c.dayOfMonth + 1, mes: nomeMes, ano }) };
  },
  /** Meses de um ano mostrado: [{ i, nome, dias }] */
  meses(ano) {
    const d = calApi();
    if (d) return d.meses(ano).filter((m) => m.existe !== false);
    const c = this.cal();
    const bis = !!c?.isLeapYear?.(ano - this.deslocAno());
    return (c?.months?.values ?? []).map((m, i) => ({ i, nome: game.i18n.localize(m.name ?? `${i + 1}`), dias: Number(bis && m.leapDays != null ? m.leapDays : m.days) || 0 }));
  },
  /** Dia (1..), mês (0..) e ano mostrado → td; null se a data não existe. */
  tdDe(ano, mes, dia) {
    const d = calApi();
    if (d) return d.tdDe(ano, mes, dia);
    const c = this.cal();
    if (!c?.componentsToTime) return null;
    const meses = this.meses(ano);
    mes = Math.trunc(mes); dia = Math.trunc(dia);
    if (!meses[mes] || dia < 1 || dia > meses[mes].dias) return null;
    let doy = dia - 1;
    for (let i = 0; i < mes; i++) doy += meses[i].dias;
    try {
      return Math.floor(c.componentsToTime({ year: Math.trunc(ano) - this.deslocAno(), day: doy, hour: 0, minute: 0, second: 0 }) / this.segDia());
    } catch (err) { avisoUmaVez("tdDe", err); return null; }
  },
  /** "Dia 12 de Flamerule de 1492" (sem a hora). */
  textoDia(td) {
    try { return this.partes(td).texto; } catch (err) { avisoUmaVez("textoDia", err); return T("Tempo.DiaN", { n: td + 1 }); }
  },
  /** "22:00" a partir dos minutos do dia. */
  textoHora(min) {
    if (min == null || !Number.isFinite(Number(min))) return "";
    const mph = this.dia().minPorHora;
    const h = Math.floor(min / mph), m = Math.round(min - h * mph);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  },
  /** Chave para ordenar: dia e minuto (pistas sem hora vão para o começo do dia). */
  ordem(q) { return q ? q.td * 100000 + (q.min ?? -1) : Infinity; }
};
