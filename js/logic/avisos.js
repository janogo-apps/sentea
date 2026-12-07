// Aviso dentro de la app (sin notificaciones del sistema): alumnos por confirmar. Módulo puro.
import { proximoJueves, sumarDias, diaMesCorto } from './fechas.js';
import { suspendidosDe, cicloVigente } from './ciclos.js';
import { listarAlumnos } from './alumnos.js';

// Próximo jueves con clase: hoy si es jueves y no está suspendido; si no, el siguiente no suspendido.
export function proximaClase(estado, hoy) {
  const susp = suspendidosDe(estado);
  let f = proximoJueves(hoy);
  for (let i = 0; susp.has(f) && i < 520; i++) f = sumarDias(f, 7);
  return f;
}

// Desde el lunes de la semana de la próxima clase: { fecha, cantidad, alumnos } con los alumnos
// activos que tienen ciclo vigente ese jueves y siguen "sin confirmar". Si no hay o estamos fuera
// de esa ventana, null.
export function pendientesConfirmar(estado, hoy) {
  const fecha = proximaClase(estado, hoy);
  if (hoy < sumarDias(fecha, -3)) return null;
  const marcados = new Set(estado.asistencias.filter((a) => a.fecha === fecha).map((a) => a.alumnoId));
  const alumnos = listarAlumnos(estado).filter((a) => !marcados.has(a.id) && cicloVigente(estado, a.id, fecha));
  return alumnos.length ? { fecha, cantidad: alumnos.length, alumnos } : null;
}

// "Pendiente: confirmar 3 alumnos para el jueves 10-dic"
export function textoPendientes({ fecha, cantidad }) {
  return `Pendiente: confirmar ${cantidad} ${cantidad === 1 ? 'alumno' : 'alumnos'} para el jueves ${diaMesCorto(fecha)}`;
}
