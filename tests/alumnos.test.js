import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearEstadoVacio } from '../js/logic/store.js';
import {
  normalizarTelefono, formatearTelefono, agregarAlumno, editarAlumno,
  desactivarAlumno, reactivarAlumno, listarAlumnos, ErrorValidacion
} from '../js/logic/alumnos.js';

const OPTS = { hoy: '2026-12-07' };
const base = (o = {}) => ({ nombre: 'Ana', telefono: '912345678', correo: '', ...o });

test('normaliza los formatos de celular aceptados', () => {
  for (const t of ['9 1234 5678', '+56912345678', '56 9 1234 5678', '912345678', '+56 9 1234-5678']) {
    assert.equal(normalizarTelefono(t), '+56912345678', t);
  }
});

test('rechaza teléfonos que no son celular chileno', () => {
  for (const t of ['', '+56 9 ', '812345678', '91234567', '9123456789', '+56 2 2345 6789', '+54912345678', 'abc', null]) {
    assert.equal(normalizarTelefono(t), null, String(t));
  }
  assert.throws(() => agregarAlumno(crearEstadoVacio(), base({ telefono: '2 2345 6789' }), OPTS),
    (e) => e instanceof ErrorValidacion && /9 dígitos que empiecen con 9/.test(e.campos.telefono));
});

test('formatea el teléfono para mostrar', () => {
  assert.equal(formatearTelefono('+56912345678'), '+56 9 1234 5678');
});

test('nombre obligatorio y sin espacios sobrantes', () => {
  assert.throws(() => agregarAlumno(crearEstadoVacio(), base({ nombre: '   ' }), OPTS),
    (e) => e instanceof ErrorValidacion && Boolean(e.campos.nombre));
  const { alumno } = agregarAlumno(crearEstadoVacio(), base({ nombre: '  Ana   María  ' }), OPTS);
  assert.equal(alumno.nombre, 'Ana María');
});

test('correo opcional, y si viene debe ser válido', () => {
  const { alumno } = agregarAlumno(crearEstadoVacio(), base({ correo: '  ' }), OPTS);
  assert.equal(alumno.correo, '');
  const ok = agregarAlumno(crearEstadoVacio(), base({ correo: ' ana@ejemplo.cl ' }), OPTS);
  assert.equal(ok.alumno.correo, 'ana@ejemplo.cl');
  for (const c of ['ana', 'ana@', 'ana@ejemplo', 'a b@ejemplo.cl']) {
    assert.throws(() => agregarAlumno(crearEstadoVacio(), base({ correo: c }), OPTS),
      (e) => e instanceof ErrorValidacion && Boolean(e.campos.correo), c);
  }
});

test('agregar guarda el alumno normalizado, activo y con fecha', () => {
  const e0 = crearEstadoVacio();
  const { estado, alumno } = agregarAlumno(e0, base({ telefono: '9 1234 5678' }), { ...OPTS, id: 'a1' });
  assert.deepEqual(alumno, { id: 'a1', nombre: 'Ana', telefono: '+56912345678', correo: '', activo: true, creado: '2026-12-07' });
  assert.equal(estado.alumnos.length, 1);
  assert.equal(e0.alumnos.length, 0, 'no muta el estado original');
});

test('advierte sin bloquear si otro alumno activo tiene el mismo teléfono', () => {
  let { estado } = agregarAlumno(crearEstadoVacio(), base(), { ...OPTS, id: 'a1' });
  const r = agregarAlumno(estado, base({ nombre: 'Bea', telefono: '+56 9 1234 5678' }), { ...OPTS, id: 'b1' });
  assert.equal(r.estado.alumnos.length, 2);
  assert.match(r.advertencias[0], /Ana/);
  // Si el otro está inactivo, no hay advertencia.
  estado = desactivarAlumno(estado, 'a1').estado;
  assert.deepEqual(agregarAlumno(estado, base({ nombre: 'Bea' }), OPTS).advertencias, []);
  // Editar al mismo alumno sin cambiar teléfono no se advierte a sí mismo.
  const solo = agregarAlumno(crearEstadoVacio(), base(), { ...OPTS, id: 'a1' }).estado;
  assert.deepEqual(editarAlumno(solo, 'a1', { nombre: 'Ana P.' }).advertencias, []);
});

test('editar valida y actualiza', () => {
  const { estado } = agregarAlumno(crearEstadoVacio(), base(), { ...OPTS, id: 'a1' });
  const r = editarAlumno(estado, 'a1', { telefono: '56 9 8765 4321', correo: 'ana@ejemplo.cl' });
  assert.equal(r.alumno.telefono, '+56987654321');
  assert.equal(r.alumno.nombre, 'Ana');
  assert.throws(() => editarAlumno(estado, 'a1', { telefono: '123' }), ErrorValidacion);
  assert.throws(() => editarAlumno(estado, 'nope', {}), /No se encontró/);
});

test('desactivar y reactivar', () => {
  let { estado } = agregarAlumno(crearEstadoVacio(), base(), { ...OPTS, id: 'a1' });
  estado = desactivarAlumno(estado, 'a1').estado;
  assert.equal(estado.alumnos[0].activo, false);
  assert.deepEqual(listarAlumnos(estado), []);
  assert.equal(listarAlumnos(estado, { incluirInactivos: true }).length, 1);
  estado = reactivarAlumno(estado, 'a1').estado;
  assert.equal(estado.alumnos[0].activo, true);
  assert.equal(listarAlumnos(estado).length, 1);
});

test('lista ordenada por nombre con reglas del español', () => {
  let estado = crearEstadoVacio();
  const nombres = ['Ñandú', 'zoe', 'Álvaro', 'Nicolás', 'beatriz', 'Óscar'];
  nombres.forEach((nombre, i) => {
    estado = agregarAlumno(estado, base({ nombre, telefono: `9123456${String(i).padStart(2, '0')}` }), OPTS).estado;
  });
  assert.deepEqual(listarAlumnos(estado).map((a) => a.nombre), ['Álvaro', 'beatriz', 'Nicolás', 'Ñandú', 'Óscar', 'zoe']);
});

test('no existe una función para borrar alumnos', async () => {
  const mod = await import('../js/logic/alumnos.js');
  assert.ok(!Object.keys(mod).some((k) => /borrar|eliminar/i.test(k)));
});
