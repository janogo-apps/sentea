// Asistencia por jueves. Módulo puro.
// estado.asistencias: { alumnoId, cicloId, fecha, estado: 'asistio' | 'falto' | 'aviso' }, una por alumno y fecha.
import { esJueves } from './fechas.js';
import { suspendidosDe, cicloVigente } from './ciclos.js';

export const ESTADOS_ASISTENCIA = ['asistio', 'falto', 'aviso'];

export function asistenciaDe(estado, alumnoId, fecha) {
  return estado.asistencias.find((a) => a.alumnoId === alumnoId && a.fecha === fecha);
}

// valor null (o undefined) desmarca.
export function marcarAsistencia(estado, { alumnoId, fecha, estado: valor }) {
  if (!esJueves(fecha)) throw new Error('La asistencia se marca solo en jueves.');
  if (suspendidosDe(estado).has(fecha)) throw new Error('Este jueves está suspendido.');
  const resto = estado.asistencias.filter((a) => !(a.alumnoId === alumnoId && a.fecha === fecha));
  if (valor == null) return { estado: { ...estado, asistencias: resto }, asistencia: null };
  if (!ESTADOS_ASISTENCIA.includes(valor)) throw new Error('Estado de asistencia desconocido.');
  const ciclo = cicloVigente(estado, alumnoId, fecha);
  if (!ciclo) throw new Error('El alumno no tiene un ciclo vigente ese jueves.');
  const asistencia = { alumnoId, cicloId: ciclo.id, fecha, estado: valor };
  return { estado: { ...estado, asistencias: [...resto, asistencia] }, asistencia };
}
