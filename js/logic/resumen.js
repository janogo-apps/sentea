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

  const delMes = estado.asistencias.filter((a) => mesDe(a.fecha) === mes);
  const cuenta = { asistio: 0, falto: 0, aviso: 0 };
  for (const a of delMes) cuenta[a.estado]++;
  const marcadas = cuenta.asistio + cuenta.falto + cuenta.aviso;
  const asistenciaPromedio = marcadas ? Math.round((cuenta.asistio / marcadas) * 100) : null;

  // Por alumno activo: asistencias del mes y clases que le tocaron (hasta hoy).
  const porAlumno = new Map();
  for (const a of estado.alumnos) if (a.activo) porAlumno.set(a.id, { alumno: a, asistio: 0, falto: 0, aviso: 0, clases: 0 });
  for (const a of delMes) {
    const r = porAlumno.get(a.alumnoId);
    if (r) r[a.estado]++;
  }
  for (const c of estado.ciclos) {
    const r = porAlumno.get(c.alumnoId);
    if (r) r.clases += juevesDelCiclo(c, susp).filter((f) => mesDe(f) === mes && f <= hoy).length;
  }
  const filas = [...porAlumno.values()];
  const porNombre = (a, b) => collator.compare(a.alumno.nombre, b.alumno.nombre);
  const masConstantes = filas.filter((r) => r.asistio > 0)
    .sort((a, b) => b.asistio - a.asistio || porNombre(a, b)).slice(0, 3);
  const masInasistencias = filas.filter((r) => r.falto + r.aviso > 0)
    .sort((a, b) => (b.falto + b.aviso) - (a.falto + a.aviso) || porNombre(a, b)).slice(0, 3);

  const { cobrado, porCobrar } = totales(estado, { mes, hoy });
  return {
    mes, clasesRealizadas, clasesDelMes, suspendidas, asistenciaPromedio, asistencias: cuenta,
    cobrado, porCobrar, masConstantes, masInasistencias
  };
}
