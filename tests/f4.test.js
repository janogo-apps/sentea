import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio } from '../js/logic/store.js';
import { agregarAlumno, desactivarAlumno, ErrorValidacion } from '../js/logic/alumnos.js';
import { crearCiclo, juevesDelCiclo, claseNumero, otorgarRecuperacion, quitarRecuperacion } from '../js/logic/ciclos.js';
import { suspenderJueves } from '../js/logic/sesiones.js';
import { marcarAsistencia } from '../js/logic/asistencia.js';
import { registrarPago } from '../js/logic/pagos.js';
import { reservarPrueba } from '../js/logic/reservas.js';
import { resumenMes } from '../js/logic/resumen.js';

const HOY = '2026-12-28'; // lunes; jueves de diciembre: 3, 10, 17, 24, 31

function con(...nombres) {
  let e = crearEstadoVacio();
  nombres.forEach((n, i) => {
    e = agregarAlumno(e, { nombre: n, telefono: `9000000${String(i).padStart(2, '0')}` }, { id: n.toLowerCase(), hoy: '2026-10-01' }).estado;
  });
  return e;
}
const marcar = (e, id, fecha, estado) => marcarAsistencia(e, { alumnoId: id, fecha, estado }).estado;

// ---------- Resumen ----------
test('resumenMes: mes vacío', () => {
  const r = resumenMes(crearEstadoVacio(), { mes: '2026-12', hoy: HOY });
  assert.deepEqual([r.clasesRealizadas, r.clasesDelMes, r.suspendidas, r.asistenciaPromedio], [0, 5, 0, null]);
  assert.deepEqual([r.masConstantes, r.masInasistencias], [[], []]);
  assert.equal(r.cobrado.total, 0);
});

test('resumenMes: mes con suspensión, solo cuenta hasta hoy y jueves con asistencia', () => {
  let e = con('Ana', 'Bea');
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = suspenderJueves(e, '2026-12-10').estado;
  e = marcar(e, 'ana', '2026-12-03', 'confirmado');
  e = marcar(e, 'ana', '2026-12-17', 'confirmado');
  e = marcar(e, 'bea', '2026-12-17', 'no_asiste');
  // 24/12 sin asistencias marcadas: no cuenta como realizada. 31/12 es futuro respecto de HOY.
  const r = resumenMes(e, { mes: '2026-12', hoy: HOY });
  assert.equal(r.suspendidas, 1);
  assert.equal(r.clasesDelMes, 4);
  assert.equal(r.clasesRealizadas, 2);
  assert.equal(r.asistenciaPromedio, 67);
  // A mitad de mes.
  assert.equal(resumenMes(e, { mes: '2026-12', hoy: '2026-12-16' }).clasesRealizadas, 1);
});

test('resumenMes: el promedio es confirmados / (confirmados + no asiste); el justificado no cuenta', () => {
  let e = con('Ana', 'Bea', 'Caro', 'Dani');
  for (const id of ['ana', 'bea', 'caro', 'dani']) e = crearCiclo(e, { alumnoId: id, tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = marcar(e, 'ana', '2026-12-03', 'confirmado');
  e = marcar(e, 'bea', '2026-12-03', 'confirmado');
  e = marcarAsistencia(e, { alumnoId: 'caro', fecha: '2026-12-03', estado: 'justificado', nota: 'Médico' }).estado;
  e = marcar(e, 'dani', '2026-12-03', 'no_asiste');
  const r = resumenMes(e, { mes: '2026-12', hoy: HOY });
  assert.equal(r.asistenciaPromedio, 67);
  assert.deepEqual(r.asistencias, { confirmado: 2, no_asiste: 1, justificado: 1 });
  assert.equal(resumenMes(e, { mes: '2026-11', hoy: HOY }).asistenciaPromedio, null);
});

test('resumenMes: top 3 con empates (por nombre), solo activos, cifras separadas', () => {
  let e = con('Zoe', 'Ana', 'Beto', 'Ñandú', 'Eli');
  for (const id of ['zoe', 'ana', 'beto', 'ñandú', 'eli']) e = crearCiclo(e, { alumnoId: id, tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  for (const f of ['2026-12-03', '2026-12-10']) for (const id of ['zoe', 'ana', 'beto', 'ñandú']) e = marcar(e, id, f, 'confirmado');
  e = marcar(e, 'eli', '2026-12-03', 'no_asiste');
  e = marcar(e, 'eli', '2026-12-10', 'no_asiste');
  e = marcar(e, 'zoe', '2026-12-17', 'no_asiste');
  e = marcarAsistencia(e, { alumnoId: 'zoe', fecha: '2026-12-24', estado: 'justificado', nota: 'Viaje' }).estado;
  e = marcar(e, 'ana', '2026-12-17', 'no_asiste');
  e = marcar(e, 'ana', '2026-12-24', 'no_asiste');
  e = marcar(e, 'beto', '2026-12-17', 'confirmado');
  const r = resumenMes(e, { mes: '2026-12', hoy: HOY });
  assert.deepEqual(r.masConstantes.map((x) => [x.alumno.nombre, x.confirmado]), [['Beto', 3], ['Ana', 2], ['Ñandú', 2]]);
  assert.deepEqual(r.masInasistencias.map((x) => [x.alumno.nombre, x.no_asiste, x.justificado]), [['Ana', 2, 0], ['Eli', 2, 0], ['Zoe', 1, 1]]);
  assert.equal(r.masConstantes[0].clases, 4, 'Beto tuvo 4 clases hasta el 28/12');
  e = desactivarAlumno(e, 'beto').estado;
  assert.ok(!resumenMes(e, { mes: '2026-12', hoy: HOY }).masConstantes.some((x) => x.alumno.id === 'beto'));
});

test('resumenMes reutiliza totales de pagos', () => {
  let e = con('Ana');
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c' }).estado;
  e = registrarPago(e, { cicloId: 'c', medio: 'efectivo', fecha: '2026-12-01' }, { hoy: HOY }).estado;
  const r = resumenMes(e, { mes: '2026-12', hoy: HOY });
  assert.equal(r.cobrado.efectivo, 34000);
  assert.equal(r.porCobrar.total, 0);
});

// ---------- Reserva de clase de prueba ----------
test('reservarPrueba: alumno nuevo con ciclo prueba gratis ese jueves', () => {
  const r = reservarPrueba(crearEstadoVacio(), { nombre: ' Vale  Ficticia ', telefono: '9 5555 0199', fecha: '2026-12-10' }, { hoy: '2026-12-07' });
  assert.equal(r.alumno.nombre, 'Vale Ficticia');
  assert.equal(r.alumno.telefono, '+56955550199');
  assert.deepEqual([r.ciclo.tipo, r.ciclo.fechaInicio, r.ciclo.precio, r.ciclo.clasesTotales], ['prueba', '2026-12-10', 0, 1]);
  assert.deepEqual(r.advertencias, []);
  assert.throws(() => reservarPrueba(crearEstadoVacio(), { nombre: '', telefono: '123', fecha: '2026-12-10' }),
    (err) => err instanceof ErrorValidacion && Boolean(err.campos.nombre && err.campos.telefono));
  assert.throws(() => reservarPrueba(crearEstadoVacio(), { nombre: 'X', telefono: '912345678', fecha: '2026-12-11' }), /jueves/);
});

test('reservarPrueba: teléfono existente usa ese alumno (y lo reactiva) con aviso', () => {
  let e = con('Ana');
  const r = reservarPrueba(e, { nombre: 'Otro Nombre', telefono: '+56 9 0000 0000', fecha: '2026-12-10' });
  assert.equal(r.alumno.id, 'ana');
  assert.equal(r.estado.alumnos.length, 1);
  assert.match(r.advertencias[0], /Ya existía Ana/);
  e = desactivarAlumno(e, 'ana').estado;
  const r2 = reservarPrueba(e, { nombre: 'Ana', telefono: '900000000', fecha: '2026-12-10' });
  assert.equal(r2.alumno.activo, true);
  assert.match(r2.advertencias.join(' '), /reactivó/);
});

test('reservarPrueba: rechaza si ya tiene ciclo vigente ese día o el jueves está suspendido', () => {
  let e = con('Ana');
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  assert.throws(() => reservarPrueba(e, { nombre: 'Ana', telefono: '900000000', fecha: '2026-12-17' }), /ciclo vigente/);
  e = suspenderJueves(e, '2027-01-07').estado;
  assert.throws(() => reservarPrueba(e, { nombre: 'Bea', telefono: '911111111', fecha: '2027-01-07' }), /suspendido/);
});

// ---------- Recuperación ----------
test('recuperación: extiende el ciclo (clase 5 de 5) y registra fecha y motivo', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  const r = otorgarRecuperacion(e, 'a1', { motivo: '  viaje  ', fecha: '2026-12-08' });
  assert.equal(r.ciclo.extras, 1);
  assert.deepEqual(r.ciclo.recuperaciones, [{ fecha: '2026-12-08', motivo: 'viaje' }]);
  assert.equal(juevesDelCiclo(r.ciclo, []).at(-1), '2026-12-31');
  assert.deepEqual(claseNumero(r.ciclo, '2026-12-31', []), { n: 5, total: 5 });
  assert.equal(otorgarRecuperacion(e, 'a1').recuperacion.motivo, '', 'motivo opcional');
});

test('recuperación: cascada sobre el ciclo siguiente y vuelta al quitarla', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }, { id: 'a2' }).estado;
  e = otorgarRecuperacion(e, 'a1', { fecha: '2026-12-08' }).estado;
  assert.equal(e.ciclos.find((c) => c.id === 'a2').fechaInicio, '2027-01-07');
  e = quitarRecuperacion(e, 'a1').estado;
  assert.equal(e.ciclos.find((c) => c.id === 'a2').fechaInicio, '2026-12-31');
  assert.equal(e.ciclos.find((c) => c.id === 'a1').extras, 0);
  assert.deepEqual(e.ciclos.find((c) => c.id === 'a1').recuperaciones, []);
});

test('quitar recuperación: con asistencia en el jueves extra se rechaza; sin ella se permite', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  e = otorgarRecuperacion(e, 'a1', { fecha: '2026-12-08' }).estado;
  e = marcar(e, 'ana', '2026-12-31', 'confirmado');
  assert.throws(() => quitarRecuperacion(e, 'a1'), /ya tiene un estado marcado/);
  e = marcar(e, 'ana', '2026-12-31', null);
  assert.equal(quitarRecuperacion(e, 'a1').ciclo.extras, 0);
  assert.throws(() => quitarRecuperacion(quitarRecuperacion(e, 'a1').estado, 'a1'), /no tiene recuperaciones/);
});

test('recuperación: se rechaza en clase suelta y de prueba', () => {
  let e = con('Ana', 'Bea');
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'suelta', fechaInicio: '2026-12-03' }, { id: 's' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'prueba', fechaInicio: '2026-12-03' }, { id: 'p' }).estado;
  assert.throws(() => otorgarRecuperacion(e, 's'), /solo se otorga en ciclos de 4/);
  assert.throws(() => otorgarRecuperacion(e, 'p'), /solo se otorga en ciclos de 4/);
});
