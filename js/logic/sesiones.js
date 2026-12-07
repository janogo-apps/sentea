// Jueves de clase y suspensiones. Módulo puro.
// estado.sesiones guarda solo los jueves suspendidos: { fecha, suspendida: true }.
import { esJueves, proximoJueves } from './fechas.js';
import { suspendidosDe, reacomodarCiclos } from './ciclos.js';

export { esJueves, proximoJueves };

export function suspendidos(estado) {
  return suspendidosDe(estado);
}

export function asistenciasDelDia(estado, fecha) {
  return estado.asistencias.filter((a) => a.fecha === fecha);
}

// Sin { confirmado: true }, si ese jueves ya tiene asistencias no cambia nada y devuelve
// { requiereConfirmacion: true, asistencias: n }. Al confirmar, las borra y suspende.
export function suspenderJueves(estado, fecha, { confirmado = false } = {}) {
  if (!esJueves(fecha)) throw new Error('Solo se pueden suspender jueves.');
  if (suspendidosDe(estado).has(fecha)) throw new Error('Ese jueves ya está suspendido.');
  const n = asistenciasDelDia(estado, fecha).length;
  if (n > 0 && !confirmado) return { estado, requiereConfirmacion: true, asistencias: n, asistenciasBorradas: 0 };
  // Un justificado borrado se lleva su recuperación (el jueves suspendido ya no consume clase).
  const justificados = new Set(asistenciasDelDia(estado, fecha).filter((a) => a.estado === 'justificado').map((a) => a.id));
  const e = {
    ...estado,
    sesiones: [...estado.sesiones, { fecha, suspendida: true }],
    asistencias: estado.asistencias.filter((a) => a.fecha !== fecha),
    ciclos: estado.ciclos.map((c) => {
      const recs = c.recuperaciones ?? [];
      const quedan = recs.filter((r) => !justificados.has(r.asistenciaId));
      return quedan.length === recs.length ? c : { ...c, extras: c.extras - (recs.length - quedan.length), recuperaciones: quedan };
    })
  };
  return { estado: reacomodarCiclos(e), requiereConfirmacion: false, asistencias: n, asistenciasBorradas: n };
}

export function reactivarJueves(estado, fecha) {
  if (!suspendidosDe(estado).has(fecha)) throw new Error('Ese jueves no está suspendido.');
  const e = { ...estado, sesiones: estado.sesiones.filter((s) => !(s.fecha === fecha && s.suspendida)) };
  return { estado: reacomodarCiclos(e) };
}
