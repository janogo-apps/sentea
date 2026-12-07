// Alumnos: validación, normalización y operaciones. Módulo puro (sin DOM ni storage).
// Las operaciones no mutan: devuelven { estado, alumno, advertencias }.

export class ErrorValidacion extends Error {
  constructor(campos) {
    super(Object.values(campos).join(' '));
    this.name = 'ErrorValidacion';
    this.campos = campos; // { nombre?, telefono?, correo? }
  }
}

export const MSG_TELEFONO = 'Ingresa un celular chileno: 9 dígitos que empiecen con 9 (ej.: 9 1234 5678).';
const MSG_NOMBRE = 'El nombre es obligatorio.';
const MSG_CORREO = 'El correo no tiene un formato válido (ej.: nombre@dominio.cl).';
const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const collator = new Intl.Collator('es', { sensitivity: 'base' });

export function limpiarNombre(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

// Devuelve "+569XXXXXXXX" o null si no es un celular chileno válido.
export function normalizarTelefono(entrada) {
  let d = String(entrada ?? '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('56')) d = d.slice(2);
  if (d.length !== 9 || d[0] !== '9') return null;
  return '+56' + d;
}

// "+56912345678" -> "+56 9 1234 5678"
export function formatearTelefono(t) {
  const m = /^\+569(\d{4})(\d{4})$/.exec(t ?? '');
  return m ? `+56 9 ${m[1]} ${m[2]}` : (t ?? '');
}

export function validarCorreo(s) {
  const c = String(s ?? '').trim();
  return c === '' || RE_CORREO.test(c);
}

export function validarDatos(datos) {
  const errores = {};
  const nombre = limpiarNombre(datos.nombre);
  if (!nombre) errores.nombre = MSG_NOMBRE;
  const telefono = normalizarTelefono(datos.telefono);
  if (!telefono) errores.telefono = MSG_TELEFONO;
  const correo = String(datos.correo ?? '').trim();
  if (!validarCorreo(correo)) errores.correo = MSG_CORREO;
  return { limpio: { nombre, telefono, correo }, errores };
}

export function buscarTelefonoDuplicado(estado, telefono, excluirId) {
  return estado.alumnos.find((a) => a.activo && a.telefono === telefono && a.id !== excluirId);
}

function advertenciasDe(estado, alumno) {
  if (!alumno.activo) return [];
  const otro = buscarTelefonoDuplicado(estado, alumno.telefono, alumno.id);
  return otro ? [`Ya hay otro alumno activo con este teléfono (${otro.nombre}).`] : [];
}

export function fechaLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function nuevoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function validarOFallar(datos) {
  const { limpio, errores } = validarDatos(datos);
  if (Object.keys(errores).length) throw new ErrorValidacion(errores);
  return limpio;
}

function buscar(estado, id) {
  const a = estado.alumnos.find((x) => x.id === id);
  if (!a) throw new Error('No se encontró el alumno.');
  return a;
}

function reemplazar(estado, alumno) {
  return { ...estado, alumnos: estado.alumnos.map((a) => (a.id === alumno.id ? alumno : a)) };
}

// opts: { id, hoy } para pruebas; por defecto se generan.
export function agregarAlumno(estado, datos, opts = {}) {
  const limpio = validarOFallar(datos);
  const alumno = { id: opts.id ?? nuevoId(), ...limpio, activo: true, creado: opts.hoy ?? fechaLocal() };
  return {
    estado: { ...estado, alumnos: [...estado.alumnos, alumno] },
    alumno,
    advertencias: advertenciasDe(estado, alumno)
  };
}

export function editarAlumno(estado, id, cambios) {
  const actual = buscar(estado, id);
  const limpio = validarOFallar({
    nombre: cambios.nombre ?? actual.nombre,
    telefono: cambios.telefono ?? actual.telefono,
    correo: cambios.correo ?? actual.correo
  });
  const alumno = { ...actual, ...limpio };
  return { estado: reemplazar(estado, alumno), alumno, advertencias: advertenciasDe(estado, alumno) };
}

export function desactivarAlumno(estado, id) {
  const alumno = { ...buscar(estado, id), activo: false };
  return { estado: reemplazar(estado, alumno), alumno, advertencias: [] };
}

export function reactivarAlumno(estado, id) {
  const alumno = { ...buscar(estado, id), activo: true };
  return { estado: reemplazar(estado, alumno), alumno, advertencias: advertenciasDe(estado, alumno) };
}

export function listarAlumnos(estado, { incluirInactivos = false } = {}) {
  return estado.alumnos
    .filter((a) => incluirInactivos || a.activo)
    .sort((a, b) => collator.compare(a.nombre, b.nombre));
}
