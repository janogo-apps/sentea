// Resumen mensual. Módulo puro.
import { mesDe, sumarDias, proximoJueves } from './fechas.js';
import { suspendidosDe, juevesDelCiclo } from './ciclos.js';
import { totales } from './pagos.js';

const collator = new Intl.Collator('es', { sensitivity: 'base' });

function juevesDelMes(mes) {
  const out = [];
  for (let f = proximoJueves(`${mes}-01`); mesDe(f) === mes; f = sumarDias(f, 7)) out.push(f);
  return out;
}

export function resumenMes(estado, { mes, hoy }) {
  const susp = suspendidosDe(estado);
  const jueves = juevesDelMes(mes);
  const conAsistencia = new Set(estado.asistencias.map((a) => a.fecha));
  const suspendidas = jueves.filter((f) => susp.has(f)).length;
  const clasesDelMes = jueves.length - suspendidas;
  const clasesRealizadas = jueves.filter((f) => f <= hoy && !susp.has(f) && conAsistencia.has(f)).length;

  // Solo jueves hasta hoy: una confirmación previa de un jueves futuro aún no es asistencia.
  const delMes = estado.asistencias.filter((a) => mesDe(a.fecha) === mes && a.fecha <= hoy);
  const cuenta = { confirmado: 0, no_asiste: 0, justificado: 0 };
  for (const a of delMes) if (a.estado in cuenta) cuenta[a.estado]++;
  // El justificado no cuenta: no consume la clase.
  const base = cuenta.confirmado + cuenta.no_asiste;
  const asistenciaPromedio = base ? Math.round((cuenta.confirmado / base) * 100) : null;

  // Por alumno activo: asistencias del mes y clases que le tocaron (hasta hoy).
  const porAlumno = new Map();
  for (const a of estado.alumnos) if (a.activo) porAlumno.set(a.id, { alumno: a, confirmado: 0, no_asiste: 0, justificado: 0, clases: 0 });
  for (const a of delMes) {
    const r = porAlumno.get(a.alumnoId);
    if (r && a.estado in cuenta) r[a.estado]++;
  }
  for (const c of estado.ciclos) {
    const r = porAlumno.get(c.alumnoId);
    if (r) r.clases += juevesDelCiclo(c, susp).filter((f) => mesDe(f) === mes && f <= hoy).length;
  }
  const filas = [...porAlumno.values()];
  const porNombre = (a, b) => collator.compare(a.alumno.nombre, b.alumno.nombre);
  const masConstantes = filas.filter((r) => r.confirmado > 0)
    .sort((a, b) => b.confirmado - a.confirmado || porNombre(a, b)).slice(0, 3);
  // Ordena por no asiste; el justificado se muestra aparte y solo desempata.
  const masInasistencias = filas.filter((r) => r.no_asiste + r.justificado > 0)
    .sort((a, b) => b.no_asiste - a.no_asiste || b.justificado - a.justificado || porNombre(a, b)).slice(0, 3);

  const { cobrado, porCobrar } = totales(estado, { mes, hoy });
  return {
    mes, clasesRealizadas, clasesDelMes, suspendidas, asistenciaPromedio, asistencias: cuenta,
    cobrado, porCobrar, masConstantes, masInasistencias
  };
}
