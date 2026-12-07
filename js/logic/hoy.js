// Vista de un jueves: filas de asistencia, alertas y conteos. Módulo puro.
import { suspendidosDe, cicloVigente, claseNumero, estadoPago, ultimoJueves, ciclosDeAlumno, etiquetaClase } from './ciclos.js';
import { asistenciaDe } from './asistencia.js';
import { listarAlumnos } from './alumnos.js';

// fecha: jueves mostrado. hoy: fecha real (para el estado de pago).
export function vistaJueves(estado, fecha, hoy) {
  const susp = suspendidosDe(estado);
  const suspendido = susp.has(fecha);
  const filas = [];
  const sinCiclo = [];
  for (const alumno of listarAlumnos(estado)) {
    const ciclo = cicloVigente(estado, alumno.id, fecha);
    if (!ciclo) {
      if (alumno.creado <= fecha) sinCiclo.push(alumno);
      continue;
    }
    const num = claseNumero(ciclo, fecha, susp);
    if (!num) continue; // jueves suspendido
    const fin = ultimoJueves(ciclo, susp);
    filas.push({
      alumno,
      ciclo,
      n: num.n,
      total: num.total,
      etiqueta: etiquetaClase(ciclo, num.n, num.total),
      pago: estadoPago(ciclo, estado.pagos, hoy, susp),
      asistencia: asistenciaDe(estado, alumno.id, fecha)?.estado ?? null,
      nota: asistenciaDe(estado, alumno.id, fecha)?.nota ?? null,
      tieneSiguiente: ciclosDeAlumno(estado, alumno.id).some((c) => c.fechaInicio > fin)
    });
  }

  const alertas = [];
  for (const f of filas) {
    const nombre = f.alumno.nombre;
    if (f.pago === 'pendiente' && f.n === 1) {
      alertas.push({ tipo: 'pagar', etiqueta: 'Pagar hoy', alumnoId: f.alumno.id, cicloId: f.ciclo.id, texto: `${nombre} empieza ciclo nuevo, pago pendiente` });
    }
    if (f.pago === 'vencido') {
      alertas.push({ tipo: 'vencido', etiqueta: 'Pago vencido', alumnoId: f.alumno.id, cicloId: f.ciclo.id, texto: `${nombre} tiene el ciclo en curso sin pago` });
    }
    if (f.n === f.total && !f.tieneSiguiente) {
      alertas.push({ tipo: 'renovar', etiqueta: 'Última clase: renovar', alumnoId: f.alumno.id, cicloId: f.ciclo.id, texto: `${nombre} cierra su ciclo este jueves (${f.etiqueta.toLowerCase()})` });
    }
  }
  if (!suspendido) {
    for (const a of sinCiclo) {
      alertas.push({ tipo: 'sinCiclo', etiqueta: 'Sin ciclo activo', alumnoId: a.id, texto: `${a.nombre} no tiene ciclo para este jueves` });
    }
  }

  const conteo = { confirmado: 0, no_asiste: 0, justificado: 0, sin_confirmar: 0 };
  for (const f of filas) conteo[f.asistencia ?? 'sin_confirmar']++;
  return { fecha, suspendido, filas, alertas, conteo };
}
