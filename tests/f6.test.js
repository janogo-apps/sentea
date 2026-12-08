import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio } from '../js/logic/store.js';
import { agregarAlumno } from '../js/logic/alumnos.js';
import {
  crearCiclo, eliminarCiclo, editarCiclo, puedeEditar, puedeEliminar, otorgarRecuperacion, ultimoJueves
} from '../js/logic/ciclos.js';
import { suspenderJueves } from '../js/logic/sesiones.js';
import { marcarAsistencia } from '../js/logic/asistencia.js';
import { registrarPago, anularPago } from '../js/logic/pagos.js';

const HOY = '2026-12-08';
function base() {
  let e = crearEstadoVacio();
  e = agregarAlumno(e, { nombre: 'Ana', telefono: '900000000' }, { id: 'ana', hoy: '2026-10-01' }).estado;
  e = agregarAlumno(e, { nombre: 'Bea', telefono: '911111111' }, { id: 'bea', hoy: '2026-10-01' }).estado;
  return e;
}
const ciclo = (e, id) => e.ciclos.find((c) => c.id === id);
const marcar = (e, alumnoId, fecha, estado, nota) => marcarAsistencia(e, { alumnoId, fecha, estado, nota }).estado;
// Ana: c1 desde 03/12 (4 clases) y c2 pedido para el 31/12.
function dosCiclos() {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  return crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }, { id: 'c2' }).estado;
}

// ---------- Eliminar ----------
test('eliminar: con pago se rechaza; tras anularlo, se elimina', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = registrarPago(e, { cicloId: 'c1', medio: 'efectivo', fecha: '2026-12-01' }, { id: 'p1', hoy: HOY }).estado;
  assert.deepEqual(puedeEliminar(e, 'c1'), { ok: false, motivo: 'Primero anula el pago.', asistencias: 0, recuperaciones: 0 });
  assert.throws(() => eliminarCiclo(e, 'c1'), /Primero anula el pago/);
  e = anularPago(e, 'p1').estado;
  assert.equal(eliminarCiclo(e, 'c1').estado.ciclos.length, 0);
});

test('eliminar sin pago borra el ciclo, sus asistencias y sus recuperaciones (y nada más)', () => {
  let e = dosCiclos();
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'b1' }).estado;
  e = marcar(e, 'ana', '2026-12-03', 'confirmado');
  e = marcar(e, 'ana', '2026-12-10', 'justificado', 'Viaje');
  e = otorgarRecuperacion(e, 'c1', { motivo: 'manual', fecha: '2026-12-05' }).estado;
  e = marcar(e, 'bea', '2026-12-03', 'confirmado');
  assert.deepEqual(puedeEliminar(e, 'c1'), { ok: true, motivo: null, asistencias: 2, recuperaciones: 2 });
  const r = eliminarCiclo(e, 'c1');
  assert.deepEqual([r.asistenciasBorradas, r.recuperacionesBorradas], [2, 2]);
  assert.deepEqual(r.estado.ciclos.map((c) => c.id).sort(), ['b1', 'c2']);
  assert.deepEqual(r.estado.asistencias.map((a) => a.alumnoId), ['bea']);
});

test('eliminar: el ciclo siguiente vuelve a su inicio pedido (cascada de vuelta)', () => {
  let e = dosCiclos();
  e = suspenderJueves(e, '2026-12-17').estado; // c1: 03, 10, 24 y 31; c2 corrido al 07/01
  assert.equal(ciclo(e, 'c2').fechaInicio, '2027-01-07');
  e = otorgarRecuperacion(e, 'c1', { fecha: '2026-12-08' }).estado; // c1 hasta el 07/01; c2 al 14/01
  assert.equal(ciclo(e, 'c2').fechaInicio, '2027-01-14');
  const r = eliminarCiclo(e, 'c1').estado;
  assert.equal(ciclo(r, 'c2').fechaInicio, '2026-12-31');
});

test('eliminar se rechaza si la cascada dejaría asistencias del ciclo siguiente fuera de ciclo', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'suelta', fechaInicio: '2026-12-31' }, { id: 's' }).estado;
  e = otorgarRecuperacion(e, 'c1', { fecha: '2026-12-08' }).estado; // c1 hasta 31/12, suelta corrida al 07/01
  assert.equal(ciclo(e, 's').fechaInicio, '2027-01-07');
  e = marcar(e, 'ana', '2027-01-07', 'confirmado');
  assert.throws(() => eliminarCiclo(e, 'c1'), /fuera de ciclo \(07\/01\)/);
});

// ---------- Editar ----------
test('editar el tipo recalcula clases y precio desde config (prueba = 0)', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = { ...e, config: { ...e.config, precioSuelta: 12000 } };
  let r = editarCiclo(e, 'c1', { tipo: 'suelta', fechaInicio: '2026-12-03' }).ciclo;
  assert.deepEqual([r.tipo, r.clasesTotales, r.precio], ['suelta', 1, 12000]);
  r = editarCiclo(e, 'c1', { tipo: 'prueba', fechaInicio: '2026-12-03' }).ciclo;
  assert.deepEqual([r.tipo, r.clasesTotales, r.precio], ['prueba', 1, 0]);
  // Mismo tipo: conserva el precio que tenía.
  const viejo = { ...e, ciclos: e.ciclos.map((c) => ({ ...c, precio: 30000 })) };
  assert.equal(editarCiclo(viejo, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-12-10' }).ciclo.precio, 30000);
});

test('editar: acortar el ciclo devuelve el siguiente a su inicio pedido', () => {
  let e = dosCiclos();
  e = suspenderJueves(e, '2026-12-17').estado;
  assert.equal(ciclo(e, 'c2').fechaInicio, '2027-01-07');
  e = editarCiclo(e, 'c1', { tipo: 'suelta', fechaInicio: '2026-12-03' }).estado;
  assert.equal(ciclo(e, 'c2').fechaInicio, '2026-12-31');
});

test('editar la fecha: debe ser jueves y no solaparse con otro ciclo', () => {
  const e = dosCiclos();
  assert.throws(() => editarCiclo(e, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-12-04' }), /jueves/);
  assert.throws(() => editarCiclo(e, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-12-10' }), /Se solapa con otro ciclo de este alumno \(31\/12 al 21\/01\)/);
  assert.throws(() => editarCiclo(e, 'c1', { tipo: 'ciclo4', fechaInicio: '2027-01-14' }), /Se solapa/);
  const r = editarCiclo(e, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-11-26' }).ciclo;
  assert.deepEqual([r.fechaInicio, r.inicioSolicitado, ultimoJueves(r, [])], ['2026-11-26', '2026-11-26', '2026-12-17']);
  assert.throws(() => editarCiclo(e, 'c1', { tipo: 'mensual', fechaInicio: '2026-12-03' }), /desconocido/);
});

test('editar: se rechaza con pago o con asistencias marcadas (de cualquier estado)', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  for (const [estado, nota] of [['confirmado'], ['no_asiste'], ['justificado', 'X']]) {
    const m = marcar(e, 'ana', '2026-12-10', estado, nota);
    assert.deepEqual(puedeEditar(m, 'c1'), { ok: false, motivo: 'Tiene 1 asistencia marcada: desmárcalas en Hoy o elimina el ciclo.' }, estado);
    assert.throws(() => editarCiclo(m, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-12-17' }), /asistencia marcada/);
  }
  const pagado = registrarPago(e, { cicloId: 'c1', medio: 'transferencia', fecha: '2026-12-01' }, { hoy: HOY }).estado;
  assert.deepEqual(puedeEditar(pagado, 'c1'), { ok: false, motivo: 'Primero anula el pago.' });
  assert.deepEqual(puedeEditar(e, 'c1'), { ok: true, motivo: null });
});

test('editar a una sola clase con recuperaciones manuales se rechaza', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = otorgarRecuperacion(e, 'c1', { fecha: '2026-12-08' }).estado;
  assert.throws(() => editarCiclo(e, 'c1', { tipo: 'suelta', fechaInicio: '2026-12-03' }), /recuperaciones/);
  assert.equal(editarCiclo(e, 'c1', { tipo: 'ciclo4', fechaInicio: '2026-12-10' }).ciclo.extras, 1, 'si sigue siendo de 4 clases, las conserva');
});
