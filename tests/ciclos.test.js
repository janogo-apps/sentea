import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio } from '../js/logic/store.js';
import { agregarAlumno } from '../js/logic/alumnos.js';
import {
  crearCiclo, juevesDelCiclo, claseNumero, cicloVigente, primerJuevesEfectivo, ultimoJueves,
  estadoPago, calendarioCiclo, resumenCiclo, inicioSugerido
} from '../js/logic/ciclos.js';
import { suspenderJueves, reactivarJueves, proximoJueves, esJueves } from '../js/logic/sesiones.js';
import { marcarAsistencia } from '../js/logic/asistencia.js';
import { vistaJueves } from '../js/logic/hoy.js';
import { sumarDias, fechaLarga, fechaCorta } from '../js/logic/fechas.js';

// Jueves de referencia: 2026-12-03, 10, 17, 24, 31 y 2027-01-07, 14.
const c4 = (fechaInicio, extra = {}) => ({ id: 'c', tipo: 'ciclo4', fechaInicio, clasesTotales: 4, extras: 0, ...extra });

function base() {
  let e = crearEstadoVacio();
  e = agregarAlumno(e, { nombre: 'Ana', telefono: '911111111' }, { id: 'ana', hoy: '2026-11-01' }).estado;
  e = agregarAlumno(e, { nombre: 'Bea', telefono: '922222222' }, { id: 'bea', hoy: '2026-11-01' }).estado;
  return e;
}

test('fechas: utilidades básicas', () => {
  assert.equal(esJueves('2026-12-10'), true);
  assert.equal(esJueves('2026-12-11'), false);
  assert.equal(esJueves('2026-02-30'), false);
  assert.equal(proximoJueves('2026-12-07'), '2026-12-10');
  assert.equal(proximoJueves('2026-12-10'), '2026-12-10');
  assert.equal(proximoJueves('2026-12-11'), '2026-12-17');
  assert.equal(sumarDias('2026-12-31', 7), '2027-01-07');
  assert.equal(fechaLarga('2026-12-10'), 'Jueves 10 de diciembre');
  assert.equal(fechaCorta('2027-01-07'), '07/01');
});

test('juevesDelCiclo sin suspensiones', () => {
  assert.deepEqual(juevesDelCiclo(c4('2026-12-03'), []), ['2026-12-03', '2026-12-10', '2026-12-17', '2026-12-24']);
});

test('juevesDelCiclo con una suspensión en medio', () => {
  assert.deepEqual(juevesDelCiclo(c4('2026-12-03'), ['2026-12-10']), ['2026-12-03', '2026-12-17', '2026-12-24', '2026-12-31']);
});

test('juevesDelCiclo que empieza en un jueves suspendido', () => {
  const c = c4('2026-12-03');
  const susp = new Set(['2026-12-03']);
  assert.deepEqual(juevesDelCiclo(c, susp), ['2026-12-10', '2026-12-17', '2026-12-24', '2026-12-31']);
  assert.equal(primerJuevesEfectivo(c, susp), '2026-12-10');
});

test('juevesDelCiclo con dos suspensiones seguidas', () => {
  assert.deepEqual(juevesDelCiclo(c4('2026-12-03'), ['2026-12-10', '2026-12-17']), ['2026-12-03', '2026-12-24', '2026-12-31', '2027-01-07']);
});

test('juevesDelCiclo con extras = 1', () => {
  const j = juevesDelCiclo(c4('2026-12-03', { extras: 1 }), []);
  assert.equal(j.length, 5);
  assert.equal(j.at(-1), '2026-12-31');
});

test('cruce de año (diciembre a enero)', () => {
  const c = c4('2026-12-24');
  assert.deepEqual(juevesDelCiclo(c, []), ['2026-12-24', '2026-12-31', '2027-01-07', '2027-01-14']);
  assert.deepEqual(claseNumero(c, '2027-01-07', []), { n: 3, total: 4 });
  assert.equal(ultimoJueves(c, ['2026-12-31']), '2027-01-21');
});

test('claseNumero en cada jueves y null fuera del ciclo', () => {
  const c = c4('2026-12-03');
  const susp = ['2026-12-17'];
  assert.deepEqual(claseNumero(c, '2026-12-03', susp), { n: 1, total: 4 });
  assert.deepEqual(claseNumero(c, '2026-12-10', susp), { n: 2, total: 4 });
  assert.equal(claseNumero(c, '2026-12-17', susp), null, 'suspendido');
  assert.deepEqual(claseNumero(c, '2026-12-24', susp), { n: 3, total: 4 });
  assert.deepEqual(claseNumero(c, '2026-12-31', susp), { n: 4, total: 4 });
  assert.equal(claseNumero(c, '2026-11-26', susp), null);
  assert.equal(claseNumero(c, '2027-01-07', susp), null);
  assert.equal(claseNumero(c, '2026-12-04', susp), null, 'no es jueves');
});

test('calendarioCiclo marca los suspendidos', () => {
  assert.deepEqual(calendarioCiclo(c4('2026-12-03'), ['2026-12-10']).map((x) => [x.fecha, x.n]), [
    ['2026-12-03', 1], ['2026-12-10', null], ['2026-12-17', 2], ['2026-12-24', 3], ['2026-12-31', 4]
  ]);
});

test('estadoPago: pendiente antes y el día de la primera clase, vencido después, pagado con pago', () => {
  const c = c4('2026-12-10');
  assert.equal(estadoPago(c, [], '2026-12-09', []), 'pendiente');
  assert.equal(estadoPago(c, [], '2026-12-10', []), 'pendiente');
  assert.equal(estadoPago(c, [], '2026-12-11', []), 'vencido');
  assert.equal(estadoPago(c, [{ cicloId: 'otro' }], '2026-12-11', []), 'vencido');
  assert.equal(estadoPago(c, [{ cicloId: 'c' }], '2026-12-11', []), 'pagado');
  // Si el primer jueves se suspende, el plazo se corre al primer jueves efectivo.
  assert.equal(estadoPago(c, [], '2026-12-15', ['2026-12-10']), 'pendiente');
});

test('crearCiclo: copia el precio de config y rechaza inicio que no es jueves', () => {
  const e = base();
  e.config.precioCiclo = 36000;
  const { ciclo } = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'x' });
  assert.deepEqual(ciclo, {
    id: 'x', alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03', inicioSolicitado: '2026-12-03',
    clasesTotales: 4, precio: 36000, extras: 0, recuperaciones: []
  });
  assert.throws(() => crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-04' }), /debe ser un jueves/);
  assert.throws(() => crearCiclo(e, { alumnoId: 'nadie', tipo: 'ciclo4', fechaInicio: '2026-12-03' }), /alumno/);
  assert.throws(() => crearCiclo(e, { alumnoId: 'ana', tipo: 'otro', fechaInicio: '2026-12-03' }), /Tipo/);
});

test('crearCiclo rechaza ciclos solapados del mismo alumno', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  assert.throws(() => crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-24' }), /Se solapa/);
  assert.throws(() => crearCiclo(e, { alumnoId: 'ana', tipo: 'suelta', fechaInicio: '2026-12-10' }), /Se solapa/);
  assert.throws(() => crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-11-12' }), /Se solapa/);
  // Justo después sí, y otro alumno en las mismas fechas también.
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  assert.equal(e.ciclos.length, 3);
});

test('suelta y prueba: total 1', () => {
  let e = base();
  e.config.precioPrueba = 8000;
  const r1 = crearCiclo(e, { alumnoId: 'ana', tipo: 'suelta', fechaInicio: '2026-12-10' });
  const r2 = crearCiclo(e, { alumnoId: 'bea', tipo: 'prueba', fechaInicio: '2026-12-10' });
  assert.deepEqual(claseNumero(r1.ciclo, '2026-12-10', []), { n: 1, total: 1 });
  assert.deepEqual(juevesDelCiclo(r2.ciclo, []), ['2026-12-10']);
  assert.equal(r1.ciclo.precio, 10000);
  assert.equal(r2.ciclo.precio, 8000);
});

test('cicloVigente y resumenCiclo', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-17' }, { id: 'b1' }).estado;
  assert.equal(cicloVigente(e, 'ana', '2026-12-07')?.id, 'a1');
  assert.equal(cicloVigente(e, 'ana', '2026-12-25'), undefined);
  assert.deepEqual(resumenCiclo(e, 'ana', '2026-12-07').n, 2, 'lunes: próxima clase es la 2');
  assert.deepEqual(resumenCiclo(e, 'ana', '2026-12-10').n, 2);
  assert.equal(resumenCiclo(e, 'bea', '2026-12-07').tipo, 'proximo');
  assert.equal(resumenCiclo(e, 'bea', '2026-12-07').inicio, '2026-12-17');
  assert.equal(resumenCiclo(e, 'ana', '2027-01-01'), null);
  assert.equal(inicioSugerido(e, 'ana', '2026-12-07', '2026-12-10'), '2026-12-31');
  assert.equal(inicioSugerido(e, 'ana', '2027-01-01', '2027-01-07'), '2027-01-07');
});

test('suspender un jueves corre los ciclos; reactivarlo los devuelve', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-31' }, { id: 'a2' }).estado;
  const r = suspenderJueves(e, '2026-12-10');
  assert.equal(r.requiereConfirmacion, false);
  const susp = new Set(['2026-12-10']);
  const a1 = r.estado.ciclos.find((c) => c.id === 'a1');
  const a2 = r.estado.ciclos.find((c) => c.id === 'a2');
  assert.equal(ultimoJueves(a1, susp), '2026-12-31');
  assert.equal(a2.fechaInicio, '2027-01-07', 'el ciclo siguiente también se corre');
  assert.equal(a2.inicioSolicitado, '2026-12-31');
  const back = reactivarJueves(r.estado, '2026-12-10').estado;
  assert.equal(back.ciclos.find((c) => c.id === 'a2').fechaInicio, '2026-12-31');
  assert.throws(() => suspenderJueves(r.estado, '2026-12-10'), /ya está suspendido/);
  assert.throws(() => suspenderJueves(e, '2026-12-11'), /jueves/);
  assert.throws(() => reactivarJueves(e, '2026-12-10'), /no está suspendido/);
});

test('suspender con asistencias: devuelve el conteo y las borra al confirmar', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  e = marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'confirmado' }).estado;
  e = marcarAsistencia(e, { alumnoId: 'bea', fecha: '2026-12-10', estado: 'no_asiste' }).estado;
  e = marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-03', estado: 'confirmado' }).estado;
  const sin = suspenderJueves(e, '2026-12-10');
  assert.equal(sin.requiereConfirmacion, true);
  assert.equal(sin.asistencias, 2);
  assert.equal(sin.estado, e, 'sin confirmar no cambia nada');
  const con = suspenderJueves(e, '2026-12-10', { confirmado: true });
  assert.equal(con.asistenciasBorradas, 2);
  assert.deepEqual(con.estado.asistencias.map((a) => a.fecha), ['2026-12-03']);
  assert.equal(con.estado.sesiones.length, 1);
});

test('marcar asistencia: asocia el ciclo, desmarca y reemplaza', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'a1' }).estado;
  e = marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'confirmado' }).estado;
  assert.deepEqual(e.asistencias, [{ id: 'as:ana:2026-12-10', alumnoId: 'ana', cicloId: 'a1', fecha: '2026-12-10', estado: 'confirmado' }]);
  e = marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'no_asiste' }).estado;
  assert.equal(e.asistencias.length, 1);
  assert.equal(e.asistencias[0].estado, 'no_asiste');
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'asistio' }), /desconocido/, 'los estados v1 ya no se aceptan');
  e = marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: null }).estado;
  assert.equal(e.asistencias.length, 0);
});

test('marcar asistencia sin ciclo o en jueves suspendido se rechaza', () => {
  let e = crearCiclo(base(), { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-03' }).estado;
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'bea', fecha: '2026-12-10', estado: 'confirmado' }), /ciclo vigente/);
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'ana', fecha: '2027-01-07', estado: 'confirmado' }), /ciclo vigente/);
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-11', estado: 'confirmado' }), /jueves/);
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'tarde' }), /desconocido/);
  e = suspenderJueves(e, '2026-12-10').estado;
  assert.throws(() => marcarAsistencia(e, { alumnoId: 'ana', fecha: '2026-12-10', estado: 'confirmado' }), /suspendido/);
});

test('vista de Hoy: filas y alertas', () => {
  let e = base();
  e = agregarAlumno(e, { nombre: 'Caro', telefono: '933333333' }, { id: 'caro', hoy: '2026-11-01' }).estado;
  e = agregarAlumno(e, { nombre: 'Dani', telefono: '944444444' }, { id: 'dani', hoy: '2026-11-01' }).estado;
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-11-19' }, { id: 'a1' }).estado; // 19, 26, 3, 10 -> última
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-10' }, { id: 'b1' }).estado; // primera, sin pago
  e = crearCiclo(e, { alumnoId: 'caro', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'c1' }).estado; // clase 2, sin pago
  e.pagos = [{ cicloId: 'a1' }];
  const v = vistaJueves(e, '2026-12-10', '2026-12-07');
  assert.deepEqual(v.filas.map((f) => [f.alumno.nombre, f.etiqueta, f.pago]), [
    ['Ana', 'Clase 4 de 4', 'pagado'], ['Bea', 'Clase 1 de 4', 'pendiente'], ['Caro', 'Clase 2 de 4', 'vencido']
  ]);
  assert.deepEqual(v.alertas.map((a) => [a.etiqueta, a.alumnoId]), [
    ['Última clase: renovar', 'ana'], ['Pagar hoy', 'bea'], ['Pago vencido', 'caro'], ['Sin ciclo activo', 'dani']
  ]);
  // Con el ciclo siguiente ya creado, no se pide renovar.
  const e2 = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-17' }).estado;
  assert.ok(!vistaJueves(e2, '2026-12-10', '2026-12-07').alertas.some((a) => a.tipo === 'renovar'));
  // Jueves suspendido: sin filas ni alertas.
  const e3 = suspenderJueves(e, '2026-12-10').estado;
  const v3 = vistaJueves(e3, '2026-12-10', '2026-12-07');
  assert.equal(v3.suspendido, true);
  assert.deepEqual([v3.filas.length, v3.alertas.length], [0, 0]);
});
