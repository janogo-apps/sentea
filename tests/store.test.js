import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio, migrar, serializar, deserializar, SCHEMA_VERSION } from '../js/logic/store.js';

test('estado vacío tiene el esquema v2 con config por defecto', () => {
  const e = crearEstadoVacio();
  assert.equal(e.schemaVersion, 2);
  assert.deepEqual(e.config, { precioCiclo: 34000, precioSuelta: 10000, precioPrueba: 0, horaClase: '19:00' });
  assert.deepEqual(e.meta, { ultimoRespaldo: null, pruebaGratisMigrada: true });
  for (const k of ['alumnos', 'ciclos', 'sesiones', 'asistencias', 'pagos']) assert.deepEqual(e[k], []);
  assert.equal('reservasPrueba' in e, false);
});

test('migrar rechaza versiones futuras', () => {
  assert.throws(() => migrar({ ...crearEstadoVacio(), schemaVersion: SCHEMA_VERSION + 1 }), /más nueva/);
});

test('migrar rechaza versiones desconocidas o datos inválidos', () => {
  assert.throws(() => migrar({ schemaVersion: 0 }), /desconocida/);
  assert.throws(() => migrar({ schemaVersion: '1' }), /desconocida/);
  assert.throws(() => migrar({}), /desconocida/);
  assert.throws(() => migrar(null), /formato/);
  assert.throws(() => migrar([]), /formato/);
  assert.throws(() => migrar({ schemaVersion: 1, alumnos: 'x' }), /lista/);
});

test('migrar v1 completa claves faltantes sin perder datos ni mutar la entrada', () => {
  const entrada = { schemaVersion: 1, alumnos: [{ id: 'a' }], config: { precioCiclo: 40000 } };
  const r = migrar(entrada);
  assert.deepEqual(r.alumnos, [{ id: 'a' }]);
  assert.deepEqual(r.pagos, []);
  assert.equal(r.config.precioCiclo, 40000);
  assert.equal(r.config.precioPrueba, 0);
  assert.equal(entrada.pagos, undefined);
});

test('migrar quita reservasPrueba vacía y conserva una con datos', () => {
  assert.equal('reservasPrueba' in migrar({ schemaVersion: 1, reservasPrueba: [] }), false);
  assert.deepEqual(migrar({ schemaVersion: 1, reservasPrueba: [{ x: 1 }] }).reservasPrueba, [{ x: 1 }]);
});

test('serializar y deserializar ida y vuelta', () => {
  const e = crearEstadoVacio();
  e.alumnos.push({ id: 'x', nombre: 'Ñandú Pérez', telefono: '+56912345678', correo: '', activo: true, creado: '2026-12-07' });
  e.meta.ultimoRespaldo = '2026-12-07T10:00:00.000Z';
  assert.deepEqual(deserializar(serializar(e)), e);
});

test('deserializar rechaza texto que no es JSON', () => {
  assert.throws(() => deserializar('{no json'), /JSON/);
});
