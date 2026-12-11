import type { SpecialDate } from "./types";

export const DAY = 86_400_000;
export const HOUR = 3_600_000;

export function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseYmd(s: string) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Semana começando na segunda-feira. */
export function startOfWeek(d: Date) {
  const s = startOfDay(d);
  const wd = (s.getDay() + 6) % 7;
  s.setDate(s.getDate() - wd);
  return s;
}

export function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

const dtf = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("pt-BR", o);
const fWeekdayDay = dtf({ weekday: "short", day: "numeric", month: "short" });
const fDayMonth = dtf({ day: "numeric", month: "short" });
const fLong = dtf({ weekday: "long", day: "numeric", month: "long" });
const fTime = dtf({ hour: "2-digit", minute: "2-digit" });
const fMonth = dtf({ month: "long", year: "numeric" });
const fFull = dtf({ day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const clean = (s: string) => s.replace(/\./g, "");
export const fmt = {
  weekdayDay: (d: Date | string) => clean(fWeekdayDay.format(new Date(d))),
  dayMonth: (d: Date | string) => clean(fDayMonth.format(new Date(d))),
  long: (d: Date | string) => fLong.format(new Date(d)),
  time: (d: Date | string) => fTime.format(new Date(d)),
  month: (d: Date) => fMonth.format(d),
  full: (d: Date | string) => fFull.format(new Date(d)),
};

export function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "há 5 min", "em 2 dias" etc. */
export function relative(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  if (abs < HOUR) return rtf.format(Math.round(diff / 60_000), "minute");
  if (abs < DAY) return rtf.format(Math.round(diff / HOUR), "hour");
  return rtf.format(Math.round(diff / DAY), "day");
}

/** Contagem regressiva curta: "1d 4h", "3h 12min", "vencido há 2h". */
export function countdown(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / HOUR);
  const m = Math.floor((abs % HOUR) / 60_000);
  const txt = d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}min` : `${m}min`;
  return { overdue: diff < 0, soon: diff >= 0 && diff < DAY, text: diff < 0 ? `vencido há ${txt}` : `${txt} restantes` };
}

function nthWeekday(year: number, month: number, weekday: number, n: number) {
  const first = new Date(year, month, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month, 1 + offset + (n - 1) * 7);
}

function easter(year: number) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Última ocorrência de um dia da semana no mês (ex.: última segunda de maio). */
function lastWeekday(year: number, month: number, weekday: number) {
  const last = new Date(year, month + 1, 0);
  return addDays(last, -((last.getDay() - weekday + 7) % 7));
}

/** Os 11 feriados federais dos Estados Unidos (lei 5 U.S.C. 6103), com nome em inglês e em português. */
export function usFederalHolidays(year: number): SpecialDate[] {
  const list: [Date, string][] = [
    [new Date(year, 0, 1), "New Year's Day (Ano Novo)"],
    [nthWeekday(year, 0, 1, 3), "Martin Luther King Jr. Day"],
    [nthWeekday(year, 1, 1, 3), "Presidents' Day (Dia dos Presidentes)"],
    [lastWeekday(year, 4, 1), "Memorial Day (Dia da Memória)"],
    [new Date(year, 5, 19), "Juneteenth (Fim da escravidão)"],
    [new Date(year, 6, 4), "Independence Day (Independência dos EUA)"],
    [nthWeekday(year, 8, 1, 1), "Labor Day (Dia do Trabalho)"],
    [nthWeekday(year, 9, 1, 2), "Columbus Day (Dia de Colombo)"],
    [new Date(year, 10, 11), "Veterans Day (Dia dos Veteranos)"],
    [nthWeekday(year, 10, 4, 4), "Thanksgiving (Ação de Graças)"],
    [new Date(year, 11, 25), "Christmas Day (Natal)"],
  ];
  return list.map(([d, name]) => ({ id: `us-${ymd(d)}`, clientId: null, date: ymd(d), name, kind: "feriado" as const }));
}

/** Clientes que atendem o público dos EUA e por isso veem os feriados de lá no calendário. */
export function usesUsHolidays(c: { id: string; name: string } | null | undefined) {
  return !!c && (c.id === "cl-bg" || /brazilian\s*gold/i.test(c.name));
}

/** Datas comemorativas relevantes para varejo e joalheria no Brasil. */
export function commemorativeDates(year: number): SpecialDate[] {
  const blackFriday = addDays(nthWeekday(year, 10, 4, 4), 1);
  const list: [Date, string][] = [
    [new Date(year, 0, 1), "Ano Novo"],
    [new Date(year, 2, 8), "Dia da Mulher"],
    [new Date(year, 2, 15), "Dia do Consumidor"],
    [easter(year), "Páscoa"],
    [nthWeekday(year, 4, 0, 2), "Dia das Mães"],
    [new Date(year, 5, 12), "Dia dos Namorados"],
    [nthWeekday(year, 7, 0, 2), "Dia dos Pais"],
    [new Date(year, 9, 12), "Dia das Crianças"],
    [blackFriday, "Black Friday"],
    [addDays(blackFriday, 3), "Cyber Monday"],
    [new Date(year, 11, 24), "Véspera de Natal"],
    [new Date(year, 11, 25), "Natal"],
    [new Date(year, 11, 31), "Réveillon"],
  ];
  return list.map(([d, name]) => ({
    id: `com-${ymd(d)}`,
    clientId: null,
    date: ymd(d),
    name,
    kind: "comemorativa" as const,
  }));
}
