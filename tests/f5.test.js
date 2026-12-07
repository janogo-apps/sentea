import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio, migrar, deserializar, SCHEMA_VERSION } from '../js/logic/store.js';
import { leerRespaldo } from '../js/logic/respaldo.js';
import { agregarAlumno, desactivarAlumno } from '../js/logic/alumnos.js';
import { crearCiclo, juevesDelCiclo, ultimoJueves, otorgarRecuperacion, quitarRecuperacion } from '../js/logic/ciclos.js';
import { suspenderJueves } from '../js/logic/sesiones.js';
import { marcarAsistencia, asistenciaDe } from '../js/logic/asistencia.js';
import { vistaJueves } from '../js/logic/hoy.js';
import { pendientesConfirmar, proximaClase, textoPendientes } from '../js/logic/avisos.js';
import { resumenMes } from '../js/logic/resumen.js';

function con(...nombres) {
  let e = crearEstadoVacio();
  nombres.forEach((n, i) => {
    e = agregarAlumno(e, { nombre: n, telefono: `9000000${String(i).padStart(2, '0')}` }, { id: n.toLowerCase(), hoy: '2026-10-01' }).estado;
  });
  return e;
}
const marcar = (e, alumnoId, fecha, estado, nota) => marcarAsistencia(e, { alumnoId, fecha, estado, nota }).estado;
const ciclo = (e, id) => e.ciclos.find((c) => c.id === id);
const fin = (e, id) => ultimoJueves(ciclo(e, id), []);

// ---------- Migración v1 -> v2 ----------
const V1 = {
  schemaVersion: 1,
  alumnos: [{ id: 'ana', nombre: 'Ana', telefono: '+56900000000', correo: '', activo: true, creado: '2026-10-01' }],
  ciclos: [{ id: 'c', alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03', inicioSolicitado: '2026-12-03', clasesTotales: 4, precio: 34000, extras: 0, recuperaciones: [] }],
  sesiones: [], pagos: [],
  asistencias: [
    { alumnoId: 'ana', cicloId: 'c', fecha: '2026-12-03', estado: 'asistio' },
    { alumnoId: 'ana', cicloId: 'c', fecha: '2026-12-10', estado: 'falto' },
    { alumnoId: 'ana', cicloId: 'c', fecha: '2026-12-17', estado: 'aviso' }
  ],
  reservasPrueba: [],
  config: { precioCiclo: 34000, precioSuelta: 10000, precioPrueba: 0 },
  meta: { ultimoRespaldo: null, pruebaGratisMigrada: true }
};

test('migración v1 -> v2: asistio -> confirmado; falto y aviso -> no_asiste; ids', () => {
  assert.equal(SCHEMA_VERSION, 2);
  const e = migrar(V1);
  assert.equal(e.schemaVersion, 2);
  assert.deepEqual(e.asistencias.map((a) => [a.id, a.estado]), [
    ['as:ana:2026-12-03', 'confirmado'], ['as:ana:2026-12-10', 'no_asiste'], ['as:ana:2026-12-17', 'no_asiste']
  ]);
  assert.equal(V1.asistencias[0].estado, 'asistio', 'no muta la entrada');
  assert.deepEqual(deserializar(JSON.stringify(V1)), e);
  // Un v2 pasa sin cambios.
  assert.deepEqual(migrar(e), e);
});

test('migración: un respaldo v1 se importa migrado; v3 se rechaza', () => {
  const r = leerRespaldo(JSON.stringify({ app: 'sentea', schemaVersion: 1, exportado: '2026-12-01T12:00:00.000Z', datos: V1 }));
  assert.equal(r.estado.schemaVersion, 2);
  assert.deepEqual(r.estado.asistencias.map((a) => a.estado), ['confirmado', 'no_asiste', 'no_asiste']);
  assert.throws(() => migrar({ ...V1, schemaVersion: 3 }), /más nueva \(v3\)/);
  assert.throws(() => leerRespaldo(JSON.stringify({ app: 'sentea', schemaVersion: 3, exportado: '2026-12-01T12:00:00.000Z', datos: { ...V1, schemaVersion: 3 } })), /más nueva/);
});

// ---------- Justificado ----------
test('justificado: exige nota y solo aplica a ciclos de 4 clases', () => {
  let e = crearCiclo(con('Ana', 'Bea'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'suelta', fechaInicio: '2026-12-10' }, { id: 's' }).estado;
  assert.throws(() => marcar(e, 'ana', '2026-12-10', 'justificado'), /nota/);
  assert.throws(() => marcar(e, 'ana', '2026-12-10', 'justificado', '   '), /nota/);
  assert.throws(() => marcar(e, 'bea', '2026-12-10', 'justificado', 'Viaje'), /solo aplica a ciclos de 4/);
});

test('justificado: extiende el ciclo, registra la recuperación y corre el ciclo siguiente', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }, { id: 'c2' }).estado;
  e = marcar(e, 'ana', '2026-12-10', 'justificado', '  Control   médico ');
  assert.deepEqual(asistenciaDe(e, 'ana', '2026-12-10'), { id: 'as:ana:2026-12-10', alumnoId: 'ana', cicloId: 'c1', fecha: '2026-12-10', estado: 'justificado', nota: 'Control médico' });
  assert.equal(ciclo(e, 'c1').extras, 1);
  assert.deepEqual(ciclo(e, 'c1').recuperaciones, [{ fecha: '2026-12-10', motivo: 'Control médico', asistenciaId: 'as:ana:2026-12-10' }]);
  assert.equal(fin(e, 'c1'), '2026-12-31');
  assert.equal(ciclo(e, 'c2').fechaInicio, '2027-01-07', 'cascada');
  // Cambiar solo la nota no vuelve a extender.
  e = marcar(e, 'ana', '2026-12-10', 'justificado', 'Otra nota');
  assert.equal(ciclo(e, 'c1').extras, 1);
  assert.equal(ciclo(e, 'c1').recuperaciones[0].motivo, 'Otra nota');
});

test('quitar el justificado (otro estado o sin confirmar) devuelve el ciclo a su estado', () => {
  let e0 = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e0 = crearCiclo(e0, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }, { id: 'c2' }).estado;
  const just = marcar(e0, 'ana', '2026-12-10', 'justificado', 'Viaje');
  for (const nuevo of ['confirmado', 'no_asiste', null]) {
    const e = marcar(just, 'ana', '2026-12-10', nuevo);
    assert.deepEqual(e.ciclos, e0.ciclos, `vuelve al ciclo original (${nuevo})`);
    assert.equal(asistenciaDe(e, 'ana', '2026-12-10')?.estado ?? null, nuevo);
  }
});

test('quitar el justificado se rechaza si el jueves extra ya tiene un estado marcado', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = marcar(e, 'ana', '2026-12-10', 'justificado', 'Viaje');
  e = marcar(e, 'ana', '2026-12-31', 'confirmado');
  assert.throws(() => marcar(e, 'ana', '2026-12-10', 'confirmado'), /jueves extra del ciclo \(31\/12\) ya tiene un estado marcado/);
  assert.throws(() => marcar(e, 'ana', '2026-12-10', null), /cambiar la justificación/);
  e = marcar(e, 'ana', '2026-12-31', null);
  assert.equal(ciclo(marcar(e, 'ana', '2026-12-10', 'confirmado'), 'c1').extras, 0);
});

test('justificados y recuperación manual conviven: cada uno quita la suya', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = marcar(e, 'ana', '2026-12-03', 'justificado', 'A');
  e = otorgarRecuperacion(e, 'c1', { motivo: 'manual', fecha: '2026-12-05' }).estado;
  e = marcar(e, 'ana', '2026-12-10', 'justificado', 'B');
  assert.equal(juevesDelCiclo(ciclo(e, 'c1'), []).length, 7);
  e = marcar(e, 'ana', '2026-12-03', 'confirmado');
  assert.deepEqual(ciclo(e, 'c1').recuperaciones.map((r) => r.motivo), ['manual', 'B']);
  e = quitarRecuperacion(e, 'c1').estado;
  assert.deepEqual(ciclo(e, 'c1').recuperaciones.map((r) => r.motivo), ['B']);
  assert.throws(() => quitarRecuperacion(e, 'c1'), /vienen de justificados/);
});

test('suspender un jueves con un justificado borra también su recuperación', () => {
  let e = crearCiclo(con('Ana'), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado;
  e = marcar(e, 'ana', '2026-12-10', 'justificado', 'Viaje');
  e = suspenderJueves(e, '2026-12-10', { confirmado: true }).estado;
  assert.equal(ciclo(e, 'c1').extras, 0);
  assert.deepEqual(ciclo(e, 'c1').recuperaciones, []);
  assert.equal(ultimoJueves(ciclo(e, 'c1'), ['2026-12-10']), '2026-12-31', '4 clases: 03, 17, 24 y 31');
});

test('vistaJueves cuenta los 4 estados y trae la nota', () => {
  let e = con('Ana', 'Bea', 'Caro', 'Dani');
  for (const id of ['ana', 'bea', 'caro', 'dani']) e = crearCiclo(e, { alumnoId: id, tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = marcar(e, 'ana', '2026-12-10', 'confirmado');
  e = marcar(e, 'bea', '2026-12-10', 'no_asiste');
  e = marcar(e, 'caro', '2026-12-10', 'justificado', 'Viaje');
  const v = vistaJueves(e, '2026-12-10', '2026-12-07');
  assert.deepEqual(v.conteo, { confirmado: 1, no_asiste: 1, justificado: 1, sin_confirmar: 1 });
  assert.equal(v.filas.find((f) => f.alumno.id === 'caro').nota, 'Viaje');
});

// ---------- Aviso de confirmación ----------
function escenarioAviso() {
  let e = con('Ana', 'Bea', 'Caro');
  for (const id of ['ana', 'bea', 'caro']) e = crearCiclo(e, { alumnoId: id, tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  return e;
}

test('pendientesConfirmar: ventana de lunes a jueves', () => {
  const e = escenarioAviso();
  assert.equal(pendientesConfirmar(e, '2026-12-06'), null, 'domingo: aún no');
  for (const hoy of ['2026-12-07', '2026-12-09', '2026-12-10']) {
    const p = pendientesConfirmar(e, hoy);
    assert.deepEqual([p.fecha, p.cantidad, p.alumnos.map((a) => a.id)], ['2026-12-10', 3, ['ana', 'bea', 'caro']], hoy);
  }
  assert.equal(pendientesConfirmar(e, '2026-12-11'), null, 'viernes: la próxima clase es en otra semana');
  const e2 = marcar(marcar(e, 'ana', '2026-12-10', 'confirmado'), 'bea', '2026-12-10', 'no_asiste');
  assert.equal(pendientesConfirmar(e2, '2026-12-08').cantidad, 1);
  assert.equal(textoPendientes(pendientesConfirmar(e2, '2026-12-08')), 'Pendiente: confirmar 1 alumno para el jueves 10-dic');
  assert.equal(textoPendientes(pendientesConfirmar(e, '2026-12-08')), 'Pendiente: confirmar 3 alumnos para el jueves 10-dic');
  assert.equal(pendientesConfirmar(marcar(e2, 'caro', '2026-12-10', 'justificado', 'X'), '2026-12-08'), null, 'cantidad 0');
});

test('pendientesConfirmar: jueves suspendido pasa a la clase siguiente', () => {
  const e = suspenderJueves(escenarioAviso(), '2026-12-10').estado;
  assert.equal(proximaClase(e, '2026-12-10'), '2026-12-17');
  assert.equal(pendientesConfirmar(e, '2026-12-08'), null, 'el lunes de la clase del 17 es el 14');
  assert.equal(pendientesConfirmar(e, '2026-12-14').fecha, '2026-12-17');
});

test('pendientesConfirmar: sin alumnos e inactivos', () => {
  assert.equal(pendientesConfirmar(crearEstadoVacio(), '2026-12-08'), null);
  assert.equal(pendientesConfirmar(con('Ana'), '2026-12-08'), null, 'sin ciclo vigente');
  let e = desactivarAlumno(escenarioAviso(), 'bea').estado;
  assert.deepEqual(pendientesConfirmar(e, '2026-12-08').alumnos.map((a) => a.id), ['ana', 'caro']);
});

// ---------- Resumen con los nuevos estados ----------
test('resumenMes: confirmados, no asiste y justificados; lo futuro no cuenta', () => {
  let e = con('Ana', 'Bea', 'Caro');
  for (const id of ['ana', 'bea', 'caro']) e = crearCiclo(e, { alumnoId: id, tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = marcar(e, 'ana', '2026-12-03', 'confirmado');
  e = marcar(e, 'bea', '2026-12-03', 'no_asiste');
  e = marcar(e, 'caro', '2026-12-03', 'justificado', 'Viaje');
  e = marcar(e, 'ana', '2026-12-10', 'confirmado'); // confirmación previa (futuro respecto de hoy)
  const r = resumenMes(e, { mes: '2026-12', hoy: '2026-12-07' });
  assert.deepEqual(r.asistencias, { confirmado: 1, no_asiste: 1, justificado: 1 });
  assert.equal(r.asistenciaPromedio, 50);
  assert.deepEqual(r.masConstantes.map((x) => [x.alumno.id, x.confirmado, x.clases]), [['ana', 1, 1]]);
  assert.deepEqual(r.masInasistencias.map((x) => [x.alumno.id, x.no_asiste, x.justificado]), [['bea', 1, 0], ['caro', 0, 1]]);
  assert.equal(resumenMes(e, { mes: '2026-12', hoy: '2026-12-10' }).masConstantes[0].confirmado, 2, 'el mismo jueves ya cuenta');
});
