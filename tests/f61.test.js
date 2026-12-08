import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio } from '../js/logic/store.js';
import { agregarAlumno } from '../js/logic/alumnos.js';
import { crearCiclo } from '../js/logic/ciclos.js';
import { suspenderJueves } from '../js/logic/sesiones.js';
import { marcarAsistencia } from '../js/logic/asistencia.js';
import { clasesConsumidas, estadoPorFecha } from '../js/logic/progreso.js';

function base() {
  let e = agregarAlumno(crearEstadoVacio(), { nombre: 'Ana', telefono: '900000000' }, { id: 'ana', hoy: '2026-10-01' }).estado;
  return crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c' }).estado; // 03, 10, 17, 24
}
const marcar = (e, fecha, estado, nota) => marcarAsistencia(e, { alumnoId: 'ana', fecha, estado, nota }).estado;

test('clasesConsumidas: antes del inicio, a mitad, el mismo jueves y al final', () => {
  const e = base();
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-01'), { consumidas: 0, total: 4 });
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-08'), { consumidas: 1, total: 4 }, 'martes: lleva 1 (el 03/12)');
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-10'), { consumidas: 2, total: 4 }, 'el mismo jueves de la clase ya cuenta');
  assert.deepEqual(clasesConsumidas(e, 'c', '2027-01-15'), { consumidas: 4, total: 4 });
});

test('clasesConsumidas: un jueves suspendido no cuenta', () => {
  const e = suspenderJueves(base(), '2026-12-10').estado; // 03, 17, 24, 31
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-15'), { consumidas: 1, total: 4 });
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-17'), { consumidas: 2, total: 4 });
});

test('clasesConsumidas: un justificado no cuenta (y el ciclo sigue siendo de 4)', () => {
  const e = marcar(base(), '2026-12-10', 'justificado', 'Viaje'); // 03, 10 J, 17, 24, 31
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-15'), { consumidas: 1, total: 4 });
  assert.deepEqual(clasesConsumidas(e, 'c', '2026-12-31'), { consumidas: 4, total: 4 });
  // No asiste sí consume.
  const n = marcar(base(), '2026-12-10', 'no_asiste');
  assert.deepEqual(clasesConsumidas(n, 'c', '2026-12-15'), { consumidas: 2, total: 4 });
});

test('estadoPorFecha: los 5 estados, con la nota del justificado', () => {
  let e = suspenderJueves(base(), '2026-12-17').estado; // 03, 10, (17), 24, 31
  e = marcar(e, '2026-12-03', 'confirmado');
  e = marcar(e, '2026-12-10', 'no_asiste');
  e = marcar(e, '2026-12-24', 'justificado', 'Control médico'); // agrega el 07/01
  assert.deepEqual(estadoPorFecha(e, 'c'), [
    { fecha: '2026-12-03', estado: 'confirmado', nota: null },
    { fecha: '2026-12-10', estado: 'no_asiste', nota: null },
    { fecha: '2026-12-17', estado: 'suspendido', nota: null },
    { fecha: '2026-12-24', estado: 'justificado', nota: 'Control médico' },
    { fecha: '2026-12-31', estado: 'sin_confirmar', nota: null },
    { fecha: '2027-01-07', estado: 'sin_confirmar', nota: null }
  ]);
  assert.throws(() => estadoPorFecha(e, 'x'), /No se encontró/);
});
