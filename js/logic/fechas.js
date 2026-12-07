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
