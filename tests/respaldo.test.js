import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio, SCHEMA_VERSION } from '../js/logic/store.js';
import { agregarAlumno } from '../js/logic/alumnos.js';
import {
  crearRespaldo, leerRespaldo, marcarRespaldo, diasDesdeRespaldo, necesitaAviso, textoHaceDias, nombreArchivo
} from '../js/logic/respaldo.js';

const AHORA = new Date(2026, 11, 7, 18, 30); // 7 dic 2026, 18:30 local

function estadoConDatos() {
  let e = crearEstadoVacio();
  e = agregarAlumno(e, { nombre: 'Ana Ficticia', telefono: '912345678' }, { id: 'a1', hoy: '2026-12-01' }).estado;
  e = agregarAlumno(e, { nombre: 'Bea Ejemplo', telefono: '987654321', correo: 'bea@ejemplo.cl' }, { id: 'b1', hoy: '2026-12-02' }).estado;
  e.config.precioPrueba = 8000;
  return e;
}

test('ida y vuelta: crearRespaldo -> leerRespaldo deja los datos iguales', () => {
  const estado = estadoConDatos();
  const r = crearRespaldo(estado, AHORA);
  assert.equal(r.app, 'sentea');
  assert.equal(r.schemaVersion, SCHEMA_VERSION);
  assert.equal(r.exportado, AHORA.toISOString());
  const { estado: leido, resumen } = leerRespaldo(JSON.stringify(r));
  // El estado local queda marcado con la misma fecha cuando la exportación termina bien.
  assert.deepEqual(leido, marcarRespaldo(estado, r.exportado));
  assert.deepEqual(resumen, { alumnos: 2, ciclos: 0, pagos: 0, exportado: AHORA.toISOString() });
  assert.equal(estado.meta.ultimoRespaldo, null, 'crearRespaldo no muta el estado');
});

test('rechaza JSON inválido', () => {
  assert.throws(() => leerRespaldo('{no es json'), /JSON válido/);
  assert.throws(() => leerRespaldo(''), /JSON válido/);
});

test('rechaza archivos de otra app o sin estructura mínima', () => {
  assert.throws(() => leerRespaldo(JSON.stringify({ app: 'otra', schemaVersion: 1, datos: {} })), /no es un respaldo de Sentea/);
  assert.throws(() => leerRespaldo('[]'), /no es un respaldo de Sentea/);
  assert.throws(() => leerRespaldo('null'), /no es un respaldo de Sentea/);
  assert.throws(() => leerRespaldo(JSON.stringify({ app: 'sentea', schemaVersion: 1 })), /incompleto/);
  const sinFecha = { ...crearRespaldo(crearEstadoVacio(), AHORA), exportado: 'ayer' };
  assert.throws(() => leerRespaldo(JSON.stringify(sinFecha)), /fecha/);
  const roto = crearRespaldo(crearEstadoVacio(), AHORA);
  roto.datos.alumnos = 'x';
  assert.throws(() => leerRespaldo(JSON.stringify(roto)), /no se puede leer/);
});

test('rechaza versiones futuras con un mensaje claro', () => {
  const r = crearRespaldo(crearEstadoVacio(), AHORA);
  const futuro = { ...r, schemaVersion: SCHEMA_VERSION + 1, datos: { ...r.datos, schemaVersion: SCHEMA_VERSION + 1 } };
  assert.throws(() => leerRespaldo(JSON.stringify(futuro)), /versión más nueva.*Actualiza la app/);
});

test('días desde el último respaldo (días de calendario)', () => {
  assert.equal(diasDesdeRespaldo({ ultimoRespaldo: null }, AHORA), null);
  assert.equal(diasDesdeRespaldo({ ultimoRespaldo: new Date(2026, 11, 7, 8, 0).toISOString() }, AHORA), 0);
  assert.equal(diasDesdeRespaldo({ ultimoRespaldo: new Date(2026, 11, 6, 23, 59).toISOString() }, AHORA), 1);
  assert.equal(diasDesdeRespaldo({ ultimoRespaldo: new Date(2026, 10, 30, 20, 0).toISOString() }, AHORA), 7);
  assert.equal(diasDesdeRespaldo({ ultimoRespaldo: new Date(2025, 11, 7).toISOString() }, AHORA), 365);
});

test('umbral del aviso', () => {
  const hace = (d) => ({ ultimoRespaldo: new Date(2026, 11, 7 - d, 12).toISOString() });
  assert.equal(necesitaAviso(hace(6), AHORA), false);
  assert.equal(necesitaAviso(hace(7), AHORA), true);
  assert.equal(necesitaAviso(hace(30), AHORA), true);
  assert.equal(necesitaAviso(hace(3), AHORA, 3), true);
  assert.equal(necesitaAviso(hace(2), AHORA, 3), false);
});

test('nunca hubo respaldo: aviso solo si hay al menos 1 alumno', () => {
  assert.equal(necesitaAviso({ ultimoRespaldo: null }, AHORA, 7, 0), false);
  assert.equal(necesitaAviso({ ultimoRespaldo: null }, AHORA, 7, 1), true);
  assert.equal(necesitaAviso(undefined, AHORA, 7, 3), true);
});

test('texto de días', () => {
  assert.equal(textoHaceDias(null), 'Nunca');
  assert.equal(textoHaceDias(0), 'hoy');
  assert.equal(textoHaceDias(1), 'hace 1 día');
  assert.equal(textoHaceDias(12), 'hace 12 días');
});

test('nombre del archivo', () => {
  assert.equal(nombreArchivo(new Date(2026, 0, 5, 23, 59)), 'sentea-respaldo-2026-01-05.json');
  assert.equal(nombreArchivo(AHORA), 'sentea-respaldo-2026-12-07.json');
});
