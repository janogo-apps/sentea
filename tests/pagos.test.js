import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio, migrar, serializar } from '../js/logic/store.js';
import { agregarAlumno, desactivarAlumno } from '../js/logic/alumnos.js';
import { crearCiclo, estadoPago } from '../js/logic/ciclos.js';
import { registrarPago, anularPago, totales, listarCiclosPorEstado } from '../js/logic/pagos.js';
import { crearRespaldo, leerRespaldo } from '../js/logic/respaldo.js';
import { vistaJueves } from '../js/logic/hoy.js';
import { sumarMeses, nombreMes } from '../js/logic/fechas.js';

const HOY = '2026-12-07'; // lunes

function escenario() {
  let e = crearEstadoVacio();
  for (const [id, tel] of [['ana', '911111111'], ['bea', '922222222'], ['caro', '933333333'], ['dani', '944444444'], ['eva', '955555555']]) {
    e = agregarAlumno(e, { nombre: id[0].toUpperCase() + id.slice(1), telefono: tel }, { id, hoy: '2026-10-01' }).estado;
  }
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-11-12' }, { id: 'a1' }).estado; // pagado en nov
  e = crearCiclo(e, { alumnoId: 'bea', tipo: 'ciclo4', fechaInicio: '2026-12-03' }, { id: 'b1' }).estado; // vencido
  e = crearCiclo(e, { alumnoId: 'caro', tipo: 'ciclo4', fechaInicio: '2026-12-10' }, { id: 'c1' }).estado; // pendiente
  e = crearCiclo(e, { alumnoId: 'dani', tipo: 'prueba', fechaInicio: '2026-12-10' }, { id: 'd1' }).estado; // gratis
  e = crearCiclo(e, { alumnoId: 'eva', tipo: 'suelta', fechaInicio: '2026-11-26' }, { id: 'e1' }).estado; // vencido, luego inactiva
  return e;
}

test('meses', () => {
  assert.equal(sumarMeses('2026-12', 1), '2027-01');
  assert.equal(sumarMeses('2026-01', -1), '2025-12');
  assert.equal(nombreMes('2026-12'), 'diciembre 2026');
});

test('estadoPago "gratis" para precio 0, sin alertas de pago en Hoy', () => {
  const e = escenario();
  const d1 = e.ciclos.find((c) => c.id === 'd1');
  assert.equal(d1.precio, 0);
  assert.equal(estadoPago(d1, [], '2026-12-20', []), 'gratis');
  const v = vistaJueves(e, '2026-12-10', HOY);
  assert.equal(v.filas.find((f) => f.alumno.id === 'dani').pago, 'gratis');
  assert.ok(!v.alertas.some((a) => a.alumnoId === 'dani' && (a.tipo === 'pagar' || a.tipo === 'vencido')));
});

test('registrarPago: monto igual al precio; rechaza segundo pago, ciclo gratis, fecha futura y medio inválido', () => {
  let e = escenario();
  const r = registrarPago(e, { cicloId: 'c1', medio: 'efectivo' }, { id: 'p1', hoy: HOY });
  assert.deepEqual(r.pago, { id: 'p1', cicloId: 'c1', alumnoId: 'caro', monto: 34000, medio: 'efectivo', fecha: HOY });
  e = r.estado;
  assert.equal(estadoPago(e.ciclos.find((c) => c.id === 'c1'), e.pagos, HOY, []), 'pagado');
  assert.throws(() => registrarPago(e, { cicloId: 'c1', medio: 'transferencia' }, { hoy: HOY }), /ya tiene un pago/);
  assert.throws(() => registrarPago(e, { cicloId: 'd1', medio: 'transferencia' }, { hoy: HOY }), /gratis/);
  assert.throws(() => registrarPago(e, { cicloId: 'b1', medio: 'cheque' }, { hoy: HOY }), /medio/);
  assert.throws(() => registrarPago(e, { cicloId: 'b1', medio: 'efectivo', fecha: '2026-12-08' }, { hoy: HOY }), /futura/);
  assert.throws(() => registrarPago(e, { cicloId: 'b1', medio: 'efectivo', fecha: '2026-13-01' }, { hoy: HOY }), /no es válida/);
  assert.throws(() => registrarPago(e, { cicloId: 'nada', medio: 'efectivo' }, { hoy: HOY }), /ciclo/);
  // Fecha editable hacia atrás.
  assert.equal(registrarPago(e, { cicloId: 'b1', medio: 'efectivo', fecha: '2026-12-01' }, { hoy: HOY }).pago.fecha, '2026-12-01');
});

test('anularPago: el ciclo vuelve a pendiente o vencido según la fecha', () => {
  let e = escenario();
  e = registrarPago(e, { cicloId: 'c1', medio: 'efectivo' }, { id: 'pc', hoy: HOY }).estado;
  e = registrarPago(e, { cicloId: 'b1', medio: 'transferencia' }, { id: 'pb', hoy: HOY }).estado;
  e = anularPago(e, 'pc').estado;
  e = anularPago(e, 'pb').estado;
  const ep = (id) => estadoPago(e.ciclos.find((c) => c.id === id), e.pagos, HOY, []);
  assert.equal(ep('c1'), 'pendiente', 'empieza el 10/12');
  assert.equal(ep('b1'), 'vencido', 'empezó el 03/12');
  assert.equal(e.pagos.length, 0);
  assert.throws(() => anularPago(e, 'pc'), /No se encontró/);
});

test('totales: mes, desglose por medio y por cobrar sin pagados, gratis ni inactivos', () => {
  let e = escenario();
  e = registrarPago(e, { cicloId: 'a1', medio: 'transferencia', fecha: '2026-11-10' }, { hoy: HOY }).estado;
  e = registrarPago(e, { cicloId: 'c1', medio: 'efectivo', fecha: '2026-12-05' }, { hoy: HOY }).estado;
  e = desactivarAlumno(e, 'eva').estado;
  const dic = totales(e, { mes: '2026-12', hoy: HOY });
  assert.deepEqual(dic.cobrado, { total: 34000, transferencia: 0, efectivo: 34000, cantidad: 1 });
  assert.deepEqual(dic.porCobrar, { total: 34000, cantidad: 1, vencidos: 1 }, 'solo b1: c1 pagado, d1 gratis, e1 inactiva');
  const nov = totales(e, { mes: '2026-11', hoy: HOY });
  assert.deepEqual(nov.cobrado, { total: 34000, transferencia: 34000, efectivo: 0, cantidad: 1 });
  assert.equal(totales(e, { mes: '2026-10', hoy: HOY }).cobrado.total, 0);
});

test('listarCiclosPorEstado: vencidos primero y orden por fecha dentro de cada grupo', () => {
  let e = escenario();
  e = agregarAlumno(e, { nombre: 'Fer', telefono: '966666666' }, { id: 'fer', hoy: '2026-10-01' }).estado;
  e = crearCiclo(e, { alumnoId: 'fer', tipo: 'ciclo4', fechaInicio: '2026-12-17' }, { id: 'f1' }).estado; // pendiente
  e = crearCiclo(e, { alumnoId: 'ana', tipo: 'ciclo4', fechaInicio: '2026-12-10' }, { id: 'a2' }).estado; // pendiente
  e = registrarPago(e, { cicloId: 'a1', medio: 'transferencia', fecha: '2026-11-10' }, { hoy: HOY }).estado;
  e = registrarPago(e, { cicloId: 'a2', medio: 'efectivo', fecha: '2026-12-06' }, { hoy: HOY }).estado;
  const g = listarCiclosPorEstado(e, HOY);
  assert.deepEqual(g.map((x) => x.estado), ['vencido', 'pendiente', 'pagado', 'gratis']);
  const ids = Object.fromEntries(g.map((x) => [x.estado, x.items.map((i) => i.ciclo.id)]));
  assert.deepEqual(ids, { vencido: ['e1', 'b1'], pendiente: ['c1', 'f1'], pagado: ['a2', 'a1'], gratis: ['d1'] });
  const b1 = g[0].items[1];
  assert.deepEqual([b1.alumno.nombre, b1.tipo, b1.primerJueves, b1.monto], ['Bea', 'ciclo4', '2026-12-03', 34000]);
  // Un alumno inactivo no aparece como deuda.
  const sinEva = listarCiclosPorEstado(desactivarAlumno(e, 'eva').estado, HOY);
  assert.deepEqual(sinEva[0].items.map((i) => i.ciclo.id), ['b1']);
});

test('migración: precioPrueba 10000 pasa a 0, también en ciclos de prueba sin pago', () => {
  const viejo = {
    schemaVersion: 1,
    alumnos: [], sesiones: [], asistencias: [], reservasPrueba: [],
    config: { precioCiclo: 34000, precioSuelta: 10000, precioPrueba: 10000 },
    ciclos: [
      { id: 'p1', tipo: 'prueba', precio: 10000 },
      { id: 'p2', tipo: 'prueba', precio: 10000 },
      { id: 's1', tipo: 'suelta', precio: 10000 }
    ],
    pagos: [{ id: 'x', cicloId: 'p2', monto: 10000 }],
    meta: { ultimoRespaldo: null }
  };
  const r = migrar(viejo);
  assert.equal(r.config.precioPrueba, 0);
  assert.deepEqual(r.ciclos.map((c) => [c.id, c.precio]), [['p1', 0], ['p2', 10000], ['s1', 10000]], 'p2 tiene pago y s1 no es prueba');
  assert.equal(r.meta.pruebaGratisMigrada, true);
  assert.equal(viejo.config.precioPrueba, 10000, 'no muta la entrada');
  // También al importar un respaldo antiguo.
  const respaldo = { app: 'sentea', schemaVersion: 1, exportado: '2026-12-01T12:00:00.000Z', datos: viejo };
  assert.equal(leerRespaldo(JSON.stringify(respaldo)).estado.config.precioPrueba, 0);
});

test('migración: un precio de prueba distinto de 10000 no se toca, y no se repite tras migrar', () => {
  const r = migrar({ schemaVersion: 1, config: { precioPrueba: 8000 }, ciclos: [{ id: 'p', tipo: 'prueba', precio: 8000 }] });
  assert.equal(r.config.precioPrueba, 8000);
  assert.equal(r.ciclos[0].precio, 8000);
  // Ya migrado: si después se configura 10000 a propósito, se respeta.
  const e = crearEstadoVacio();
  e.config.precioPrueba = 10000;
  assert.equal(migrar(JSON.parse(serializar(e))).config.precioPrueba, 10000);
});

test('respaldo ida y vuelta con pagos', () => {
  let e = registrarPago(escenario(), { cicloId: 'c1', medio: 'efectivo' }, { hoy: HOY }).estado;
  const { estado } = leerRespaldo(JSON.stringify(crearRespaldo(e, new Date(2026, 11, 7, 12))));
  assert.deepEqual(estado.pagos, e.pagos);
  assert.deepEqual(estado.ciclos, e.ciclos);
});
