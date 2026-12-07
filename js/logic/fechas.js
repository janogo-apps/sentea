// Utilidades de fecha en hora local. Módulo puro.

const p2 = (n) => String(n).padStart(2, '0');

// Date -> "YYYY-MM-DD" (hora local)
export function fechaLocal(d = new Date()) {
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
}

// Días de calendario (hora local) entre dos fechas: b - a.
export function diasEntre(a, b) {
  const da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((db - da) / 86400000); // round absorbe el cambio de horario
}

// Date -> "07-12-2026 18:30"
export function fechaHoraCorta(d) {
  return `${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

// ---------- Fechas "YYYY-MM-DD" (locales, sin hora) ----------
// Se construyen al mediodía para no tropezar con cambios de horario a medianoche.
export function parseFecha(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function esFechaValida(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fechaLocal(parseFecha(s)) === s;
}

export function sumarDias(s, n) {
  const d = parseFecha(s);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}

// 0 = domingo ... 4 = jueves
export function diaSemana(s) {
  return parseFecha(s).getDay();
}

export function esJueves(s) {
  return esFechaValida(s) && diaSemana(s) === 4;
}

// Hoy si es jueves; si no, el jueves siguiente.
export function proximoJueves(hoy) {
  return sumarDias(hoy, (4 - diaSemana(hoy) + 7) % 7);
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

// "2026-12-10" -> "Jueves 10 de diciembre"
export function fechaLarga(s) {
  const d = parseFecha(s);
  const t = `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  return t[0].toUpperCase() + t.slice(1);
}

// "2026-12-10" -> "10/12"
export function fechaCorta(s) {
  const [, m, d] = s.split('-');
  return `${d}/${m}`;
}

// ---------- Meses "YYYY-MM" ----------
export function mesDe(fecha) {
  return fecha.slice(0, 7);
}

export function sumarMeses(mes, n) {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1, 12);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
}

// "2026-12" -> "diciembre 2026"
export function nombreMes(mes) {
  const [y, m] = mes.split('-').map(Number);
  return `${MESES[m - 1]} ${y}`;
}

// "2026-12" -> "dic"
export function mesCorto(mes) {
  return MESES[Number(mes.slice(5, 7)) - 1].slice(0, 3);
}

// "2026-12-10" -> "10-dic"
export function diaMesCorto(s) {
  return `${s.slice(8, 10)}-${mesCorto(s)}`;
}
