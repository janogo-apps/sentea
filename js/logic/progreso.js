// Progreso de un ciclo: clases consumidas y estado de cada jueves. Módulo puro.
import { suspendidosDe, calendarioCiclo, juevesDelCiclo } from './ciclos.js';
import { fechaLocal } from './fechas.js';
import { CONFIG_POR_DEFECTO } from './store.js';

const p2 = (n) => String(n).padStart(2, '0');

function cicloPorId(estado, cicloId) {
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) throw new Error('No se encontró el ciclo.');
  return ciclo;
}

// Un estado por jueves del ciclo, en orden:
// { fecha, estado: 'confirmado' | 'no_asiste' | 'justificado' | 'sin_confirmar' | 'suspendido', nota }.
export function estadoPorFecha(estado, cicloId) {
  const ciclo = cicloPorId(estado, cicloId);
  const marcas = new Map(estado.asistencias.filter((a) => a.alumnoId === ciclo.alumnoId).map((a) => [a.fecha, a]));
  return calendarioCiclo(ciclo, suspendidosDe(estado)).map((j) => {
    if (j.suspendida) return { fecha: j.fecha, estado: 'suspendido', nota: null };
    const a = marcas.get(j.fecha);
    return { fecha: j.fecha, estado: a?.estado ?? 'sin_confirmar', nota: a?.nota ?? null };
  });
}

// { consumidas, total }: jueves del ciclo ya pasados, o el de hoy si ya es la hora de la clase
// (config.horaClase, "HH:MM"); sin suspendidos ni justificados. ahora: Date (fecha y hora local).
// total = clases que el ciclo consume (sin los justificados).
export function clasesConsumidas(estado, cicloId, ahora) {
  const hoy = fechaLocal(ahora);
  const hora = `${p2(ahora.getHours())}:${p2(ahora.getMinutes())}`;
  const horaClase = estado.config?.horaClase ?? CONFIG_POR_DEFECTO.horaClase;
  const cuenta = (f) => f < hoy || (f === hoy && hora >= horaClase);
  const ciclo = cicloPorId(estado, cicloId);
  const justificados = new Set(estado.asistencias
    .filter((a) => a.alumnoId === ciclo.alumnoId && a.estado === 'justificado').map((a) => a.fecha));
  const jueves = juevesDelCiclo(ciclo, suspendidosDe(estado)).filter((f) => !justificados.has(f));
  return { consumidas: jueves.filter(cuenta).length, total: jueves.length };
}
