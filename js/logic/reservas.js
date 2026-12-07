// Reserva de clase de prueba: crea (o reutiliza) el alumno y un ciclo "prueba" ese jueves. Módulo puro.
import { agregarAlumno, reactivarAlumno, normalizarTelefono, validarDatos, ErrorValidacion } from './alumnos.js';
import { crearCiclo, cicloVigente, suspendidosDe } from './ciclos.js';
import { esJueves, fechaCorta } from './fechas.js';

// opts: { hoy, idAlumno, idCiclo } para pruebas.
export function reservarPrueba(estado, { nombre, telefono, correo = '', fecha }, opts = {}) {
  if (!esJueves(fecha)) throw new Error('La clase de prueba debe ser un jueves.');
  if (suspendidosDe(estado).has(fecha)) throw new Error('Ese jueves está suspendido; elige otro.');
  const tel = normalizarTelefono(telefono);
  const existente = tel && (estado.alumnos.find((a) => a.activo && a.telefono === tel) ?? estado.alumnos.find((a) => a.telefono === tel));

  let e = estado;
  let alumno;
  const advertencias = [];
  if (existente) {
    alumno = existente;
    advertencias.push(`Ya existía ${alumno.nombre} con ese teléfono; la reserva quedó a su nombre.`);
    if (!alumno.activo) {
      ({ estado: e, alumno } = reactivarAlumno(e, alumno.id));
      advertencias.push('Estaba inactivo y se reactivó.');
    }
  } else {
    const { errores } = validarDatos({ nombre, telefono, correo });
    if (Object.keys(errores).length) throw new ErrorValidacion(errores);
    ({ estado: e, alumno } = agregarAlumno(e, { nombre, telefono, correo }, { id: opts.idAlumno, hoy: opts.hoy }));
  }

  if (cicloVigente(e, alumno.id, fecha)) {
    throw new Error(`${alumno.nombre} ya tiene un ciclo vigente el ${fechaCorta(fecha)}.`);
  }
  const { estado: e2, ciclo } = crearCiclo(e, { alumnoId: alumno.id, tipo: 'prueba', fechaInicio: fecha }, { id: opts.idCiclo });
  return { estado: e2, alumno, ciclo, advertencias };
}
