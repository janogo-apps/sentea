// Confirmación de asistencia por jueves. Módulo puro.
// Estados: "sin confirmar" (por defecto, sin registro), "confirmado", "no_asiste" y "justificado".
// estado.asistencias: { id, alumnoId, cicloId, fecha, estado, nota? }, una por alumno y fecha.
// - confirmado: cuenta como asistencia (si no llegó, se cambia a no_asiste).
// - no_asiste: la clase se consume igual.
// - justificado: nota obligatoria; no consume la clase: otorga una recuperación (extras + 1)
//   en el ciclo, con { fecha, motivo: nota, asistenciaId } y la cascada sobre el ciclo siguiente.
import { esJueves } from './fechas.js';
import { suspendidosDe, cicloVigente, otorgarRecuperacion, quitarRecuperacion } from './ciclos.js';
import { idAsistencia } from './store.js';

export const ESTADOS_ASISTENCIA = ['confirmado', 'no_asiste', 'justificado'];

const limpiarNota = (n) => String(n ?? '').replace(/\s+/g, ' ').trim();

export function asistenciaDe(estado, alumnoId, fecha) {
  return estado.asistencias.find((a) => a.alumnoId === alumnoId && a.fecha === fecha);
}

// valor null (o undefined) vuelve a "sin confirmar". nota: solo para justificado (obligatoria).
export function marcarAsistencia(estado, { alumnoId, fecha, estado: valor, nota }) {
  if (!esJueves(fecha)) throw new Error('La asistencia se marca solo en jueves.');
  if (suspendidosDe(estado).has(fecha)) throw new Error('Este jueves está suspendido.');
  if (valor != null && !ESTADOS_ASISTENCIA.includes(valor)) throw new Error('Estado de asistencia desconocido.');
  const texto = limpiarNota(nota);
  if (valor != null) {
    const vigente = cicloVigente(estado, alumnoId, fecha);
    if (!vigente) throw new Error('El alumno no tiene un ciclo vigente ese jueves.');
    if (valor === 'justificado') {
      if (!texto) throw new Error('Escribe una nota para justificar la inasistencia.');
      if (vigente.tipo !== 'ciclo4') {
        throw new Error('Justificado solo aplica a ciclos de 4 clases: una clase suelta o de prueba no se recupera. Usa «No asiste».');
      }
    }
  }
  const previa = asistenciaDe(estado, alumnoId, fecha);
  let e = estado;

  // Justificado -> justificado: solo cambia la nota (y el motivo de su recuperación).
  if (previa?.estado === 'justificado' && valor === 'justificado') {
    e = {
      ...e,
      asistencias: e.asistencias.map((a) => (a === previa ? { ...a, nota: texto } : a)),
      ciclos: e.ciclos.map((c) => (c.recuperaciones?.some((r) => r.asistenciaId === previa.id)
        ? { ...c, recuperaciones: c.recuperaciones.map((r) => (r.asistenciaId === previa.id ? { ...r, motivo: texto } : r)) }
        : c))
    };
    return { estado: e, asistencia: asistenciaDe(e, alumnoId, fecha) };
  }

  // Deja de ser justificado: se quita su recuperación (rechaza si el jueves extra ya está marcado).
  if (previa?.estado === 'justificado') {
    const id = previa.id ?? idAsistencia(alumnoId, fecha);
    const ciclo = e.ciclos.find((c) => c.recuperaciones?.some((r) => r.asistenciaId === id));
    if (ciclo) e = quitarRecuperacion(e, ciclo.id, { asistenciaId: id }).estado;
  }

  const resto = e.asistencias.filter((a) => !(a.alumnoId === alumnoId && a.fecha === fecha));
  if (valor == null) return { estado: { ...e, asistencias: resto }, asistencia: null };

  const ciclo = cicloVigente(e, alumnoId, fecha);
  const asistencia = { id: idAsistencia(alumnoId, fecha), alumnoId, cicloId: ciclo.id, fecha, estado: valor };
  if (valor === 'justificado') asistencia.nota = texto;
  e = { ...e, asistencias: [...resto, asistencia] };
  if (valor === 'justificado') {
    e = otorgarRecuperacion(e, ciclo.id, { motivo: texto, fecha, asistenciaId: asistencia.id }).estado;
  }
  return { estado: e, asistencia: asistenciaDe(e, alumnoId, fecha) };
}
