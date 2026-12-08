// Ciclos de clases. Módulo puro. Fechas "YYYY-MM-DD".
//
// Un ciclo consume jueves consecutivos desde fechaInicio, saltando los suspendidos,
// hasta juntar clasesTotales + extras. Toda clase se consume, asista o no.
//
// inicioSolicitado guarda el jueves elegido al crear el ciclo. Si una suspensión alarga
// el ciclo anterior del mismo alumno hasta pisar el siguiente, reacomodarCiclos corre
// el siguiente (fechaInicio); si después se reactiva el jueves, vuelve a su inicio solicitado.
import { esJueves, sumarDias, fechaCorta, fechaLocal, esFechaValida } from './fechas.js';

export const TIPOS = Object.freeze({
  ciclo4: { clases: 4, precio: 'precioCiclo', nombre: 'Ciclo de 4 clases' },
  suelta: { clases: 1, precio: 'precioSuelta', nombre: 'Clase suelta' },
  prueba: { clases: 1, precio: 'precioPrueba', nombre: 'Clase de prueba' }
});

export function suspendidosDe(estado) {
  return new Set(estado.sesiones.filter((s) => s.suspendida).map((s) => s.fecha));
}

const comoSet = (s) => (s instanceof Set ? s : new Set(s ?? []));

export function juevesDelCiclo(ciclo, suspendidos) {
  const susp = comoSet(suspendidos);
  const total = ciclo.clasesTotales + (ciclo.extras ?? 0);
  const out = [];
  let f = ciclo.fechaInicio;
  for (let i = 0; out.length < total && i < 1000; i++) {
    if (!susp.has(f)) out.push(f);
    f = sumarDias(f, 7);
  }
  return out;
}

// Todos los jueves desde el inicio hasta el último, marcando los suspendidos.
export function calendarioCiclo(ciclo, suspendidos) {
  const susp = comoSet(suspendidos);
  const ultimo = ultimoJueves(ciclo, susp);
  const out = [];
  let n = 0;
  for (let f = ciclo.fechaInicio; f <= ultimo; f = sumarDias(f, 7)) {
    if (susp.has(f)) out.push({ fecha: f, suspendida: true, n: null });
    else out.push({ fecha: f, suspendida: false, n: ++n });
  }
  return out;
}

export function claseNumero(ciclo, fecha, suspendidos) {
  const jueves = juevesDelCiclo(ciclo, suspendidos);
  const i = jueves.indexOf(fecha);
  return i < 0 ? null : { n: i + 1, total: jueves.length };
}

export function primerJuevesEfectivo(ciclo, suspendidos) {
  return juevesDelCiclo(ciclo, suspendidos)[0];
}

export function ultimoJueves(ciclo, suspendidos) {
  return juevesDelCiclo(ciclo, suspendidos).at(-1);
}

export function ciclosDeAlumno(estado, alumnoId) {
  return estado.ciclos.filter((c) => c.alumnoId === alumnoId).sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
}

// Ciclo que cubre esa fecha (desde su inicio hasta su último jueves), o undefined.
export function cicloVigente(estado, alumnoId, fecha) {
  const susp = suspendidosDe(estado);
  return estado.ciclos.find((c) => c.alumnoId === alumnoId && c.fechaInicio <= fecha && fecha <= ultimoJueves(c, susp));
}

// pagos: lista de { cicloId, ... }. hoy: "YYYY-MM-DD".
// 'gratis' (precio 0) | 'pagado' | 'pendiente' (hoy <= primer jueves efectivo) | 'vencido'
export function estadoPago(ciclo, pagos, hoy, suspendidos) {
  if (ciclo.precio === 0) return 'gratis';
  if (pagos.some((p) => p.cicloId === ciclo.id)) return 'pagado';
  return hoy <= primerJuevesEfectivo(ciclo, suspendidos) ? 'pendiente' : 'vencido';
}

// Lo que se muestra del alumno a la fecha `hoy`.
// { tipo: 'vigente', ciclo, n, total } (n = próxima clase o la de hoy) | { tipo: 'proximo', ciclo, inicio } | null
export function resumenCiclo(estado, alumnoId, hoy) {
  const susp = suspendidosDe(estado);
  const v = cicloVigente(estado, alumnoId, hoy);
  if (v) {
    const jueves = juevesDelCiclo(v, susp);
    return { tipo: 'vigente', ciclo: v, n: jueves.findIndex((f) => f >= hoy) + 1, total: jueves.length };
  }
  const fut = ciclosDeAlumno(estado, alumnoId).find((c) => c.fechaInicio > hoy);
  return fut ? { tipo: 'proximo', ciclo: fut, inicio: primerJuevesEfectivo(fut, susp) } : null;
}

export function etiquetaClase(ciclo, n, total) {
  if (ciclo.tipo === 'suelta') return 'Clase suelta';
  if (ciclo.tipo === 'prueba') return 'Clase de prueba';
  return `Clase ${n} de ${total}`;
}

// Jueves sugerido para un ciclo nuevo: el siguiente al fin del último ciclo si termina hoy o después; si no, el próximo jueves.
export function inicioSugerido(estado, alumnoId, hoy, proximo) {
  const susp = suspendidosDe(estado);
  let ultimo = null;
  for (const c of ciclosDeAlumno(estado, alumnoId)) {
    const u = ultimoJueves(c, susp);
    if (!ultimo || u > ultimo) ultimo = u;
  }
  return ultimo && ultimo >= proximo ? sumarDias(ultimo, 7) : proximo;
}

function nuevoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function crearCiclo(estado, { alumnoId, tipo, fechaInicio }, opts = {}) {
  if (!estado.alumnos.some((a) => a.id === alumnoId)) throw new Error('No se encontró el alumno.');
  const def = TIPOS[tipo];
  if (!def) throw new Error('Tipo de ciclo desconocido.');
  if (!esJueves(fechaInicio)) throw new Error('La fecha de inicio debe ser un jueves.');
  const ciclo = {
    id: opts.id ?? nuevoId(),
    alumnoId,
    tipo,
    fechaInicio,
    inicioSolicitado: fechaInicio,
    clasesTotales: def.clases,
    precio: estado.config[def.precio],
    extras: 0,
    recuperaciones: []
  };
  const susp = suspendidosDe(estado);
  const fin = ultimoJueves(ciclo, susp);
  for (const otro of ciclosDeAlumno(estado, alumnoId)) {
    const otroFin = ultimoJueves(otro, susp);
    if (ciclo.fechaInicio <= otroFin && otro.fechaInicio <= fin) {
      throw new Error(`Se solapa con otro ciclo de este alumno (${fechaCorta(otro.fechaInicio)} al ${fechaCorta(otroFin)}).`);
    }
  }
  return { estado: { ...estado, ciclos: [...estado.ciclos, ciclo] }, ciclo };
}

// Recalcula fechaInicio de cada ciclo para que los de un mismo alumno no se pisen
// tras suspender o reactivar jueves, y reasocia cada asistencia a su ciclo vigente.
export function reacomodarCiclos(estado) {
  const susp = suspendidosDe(estado);
  const porAlumno = new Map();
  for (const c of estado.ciclos) {
    if (!porAlumno.has(c.alumnoId)) porAlumno.set(c.alumnoId, []);
    porAlumno.get(c.alumnoId).push(c);
  }
  const nuevos = new Map();
  for (const lista of porAlumno.values()) {
    const pedido = (c) => c.inicioSolicitado ?? c.fechaInicio;
    lista.sort((a, b) => pedido(a).localeCompare(pedido(b)));
    let prevUltimo = null;
    for (const c of lista) {
      const inicio = prevUltimo && pedido(c) <= prevUltimo ? sumarDias(prevUltimo, 7) : pedido(c);
      const nc = inicio === c.fechaInicio ? c : { ...c, fechaInicio: inicio };
      nuevos.set(c.id, nc);
      prevUltimo = ultimoJueves(nc, susp);
    }
  }
  const e = { ...estado, ciclos: estado.ciclos.map((c) => nuevos.get(c.id)) };
  e.asistencias = estado.asistencias.map((a) => {
    const v = cicloVigente(e, a.alumnoId, a.fecha);
    return v && v.id !== a.cicloId ? { ...a, cicloId: v.id } : a;
  });
  return e;
}

// ---------- Recuperación excepcional (solo ciclos de 4 clases) ----------
// Agrega una clase extra al final del ciclo. Si el ciclo extendido pisa el siguiente
// del mismo alumno, ese se corre (misma regla que una suspensión).
// asistenciaId: la recuperación nace de un justificado (F5) y se quita al cambiar ese estado.
export function otorgarRecuperacion(estado, cicloId, { motivo = '', fecha, asistenciaId } = {}) {
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) throw new Error('No se encontró el ciclo.');
  if (ciclo.tipo !== 'ciclo4') throw new Error('La recuperación solo se otorga en ciclos de 4 clases.');
  const f = fecha ?? fechaLocal();
  if (!esFechaValida(f)) throw new Error('La fecha de otorgamiento no es válida.');
  const rec = { fecha: f, motivo: String(motivo ?? '').replace(/\s+/g, ' ').trim() };
  if (asistenciaId) rec.asistenciaId = asistenciaId;
  const nuevo = { ...ciclo, extras: (ciclo.extras ?? 0) + 1, recuperaciones: [...(ciclo.recuperaciones ?? []), rec] };
  const e = reacomodarCiclos({ ...estado, ciclos: estado.ciclos.map((c) => (c.id === cicloId ? nuevo : c)) });
  return { estado: e, ciclo: e.ciclos.find((c) => c.id === cicloId), recuperacion: rec };
}

// Quita una recuperación: la del justificado asistenciaId o, sin él, la última manual.
// Se rechaza si el jueves extra (el último del ciclo) ya tiene un estado marcado.
export function quitarRecuperacion(estado, cicloId, { asistenciaId } = {}) {
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) throw new Error('No se encontró el ciclo.');
  if (!(ciclo.extras > 0)) throw new Error('Este ciclo no tiene recuperaciones.');
  const recs = ciclo.recuperaciones ?? [];
  const idx = asistenciaId
    ? recs.findIndex((r) => r.asistenciaId === asistenciaId)
    : recs.findLastIndex((r) => !r.asistenciaId);
  if (idx < 0) {
    throw new Error(asistenciaId
      ? 'No se encontró la recuperación de ese justificado.'
      : 'Las recuperaciones de este ciclo vienen de justificados: se quitan cambiando ese estado en Hoy.');
  }
  const extra = ultimoJueves(ciclo, suspendidosDe(estado));
  if (estado.asistencias.some((a) => a.alumnoId === ciclo.alumnoId && a.fecha === extra)) {
    throw new Error(`El jueves extra del ciclo (${fechaCorta(extra)}) ya tiene un estado marcado; desmárcalo antes de ${asistenciaId ? 'cambiar la justificación' : 'quitar la recuperación'}.`);
  }
  const nuevo = { ...ciclo, extras: ciclo.extras - 1, recuperaciones: recs.filter((_, i) => i !== idx) };
  const e = reacomodarCiclos({ ...estado, ciclos: estado.ciclos.map((c) => (c.id === cicloId ? nuevo : c)) });
  return { estado: e, ciclo: e.ciclos.find((c) => c.id === cicloId) };
}

// ---------- Editar y eliminar ciclos (F6) ----------
// Eliminar: solo sin pago. Editar (tipo y jueves de inicio): solo sin pago ni asistencias.
// Los ciclos siguientes del alumno se recalculan con la misma cascada (reacomodarCiclos).
const tienePago = (estado, cicloId) => estado.pagos.some((p) => p.cicloId === cicloId);
const asistenciasDeCiclo = (estado, cicloId) => estado.asistencias.filter((a) => a.cicloId === cicloId);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

function cicloPorId(estado, cicloId) {
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) throw new Error('No se encontró el ciclo.');
  return ciclo;
}

// { ok, motivo, asistencias, recuperaciones }: lo que se borraría al eliminarlo.
export function puedeEliminar(estado, cicloId) {
  const ciclo = cicloPorId(estado, cicloId);
  const asistencias = asistenciasDeCiclo(estado, cicloId).length;
  const recuperaciones = (ciclo.recuperaciones ?? []).length;
  if (tienePago(estado, cicloId)) return { ok: false, motivo: 'Primero anula el pago.', asistencias, recuperaciones };
  return { ok: true, motivo: null, asistencias, recuperaciones };
}

export function puedeEditar(estado, cicloId) {
  cicloPorId(estado, cicloId);
  if (tienePago(estado, cicloId)) return { ok: false, motivo: 'Primero anula el pago.' };
  const n = asistenciasDeCiclo(estado, cicloId).length;
  if (n) {
    return { ok: false, motivo: `Tiene ${plural(n, 'asistencia marcada', 'asistencias marcadas')}: desmárcalas en Hoy o elimina el ciclo.` };
  }
  return { ok: true, motivo: null };
}

// Tras la cascada, ninguna asistencia del alumno puede quedar fuera de todo ciclo.
function sinAsistenciasHuerfanas(e, alumnoId) {
  const fuera = e.asistencias.filter((a) => a.alumnoId === alumnoId && !cicloVigente(e, alumnoId, a.fecha));
  if (fuera.length) {
    throw new Error(`Con este cambio, el ciclo siguiente se corre y ${fuera.length === 1 ? 'una asistencia quedaría' : `${fuera.length} asistencias quedarían`} fuera de ciclo (${fuera.map((a) => fechaCorta(a.fecha)).join(', ')}). Desmárcalas antes.`);
  }
  return e;
}

export function eliminarCiclo(estado, cicloId) {
  const ciclo = cicloPorId(estado, cicloId);
  const p = puedeEliminar(estado, cicloId);
  if (!p.ok) throw new Error(p.motivo);
  const e = reacomodarCiclos({
    ...estado,
    ciclos: estado.ciclos.filter((c) => c.id !== cicloId),
    asistencias: estado.asistencias.filter((a) => a.cicloId !== cicloId)
  });
  sinAsistenciasHuerfanas(e, ciclo.alumnoId);
  return { estado: e, ciclo, asistenciasBorradas: p.asistencias, recuperacionesBorradas: p.recuperaciones };
}

export function editarCiclo(estado, cicloId, { tipo, fechaInicio }) {
  const ciclo = cicloPorId(estado, cicloId);
  const p = puedeEditar(estado, cicloId);
  if (!p.ok) throw new Error(p.motivo);
  const def = TIPOS[tipo];
  if (!def) throw new Error('Tipo de ciclo desconocido.');
  if (!esJueves(fechaInicio)) throw new Error('La fecha de inicio debe ser un jueves.');
  const cambiaTipo = tipo !== ciclo.tipo;
  if (cambiaTipo && tipo !== 'ciclo4' && ciclo.extras > 0) {
    throw new Error('Tiene recuperaciones otorgadas: quítalas antes de cambiarlo a una sola clase.');
  }
  const nuevo = {
    ...ciclo,
    tipo,
    fechaInicio,
    // Si el jueves no cambia, se conserva el inicio pedido (por si estaba corrido por la cascada).
    inicioSolicitado: fechaInicio === ciclo.fechaInicio ? ciclo.inicioSolicitado ?? fechaInicio : fechaInicio,
    clasesTotales: def.clases,
    precio: cambiaTipo ? estado.config[def.precio] : ciclo.precio
  };
  const susp = suspendidosDe(estado);
  const fin = ultimoJueves(nuevo, susp);
  for (const otro of ciclosDeAlumno(estado, ciclo.alumnoId)) {
    if (otro.id === cicloId) continue;
    const otroFin = ultimoJueves(otro, susp);
    if (nuevo.fechaInicio <= otroFin && otro.fechaInicio <= fin) {
      throw new Error(`Se solapa con otro ciclo de este alumno (${fechaCorta(otro.fechaInicio)} al ${fechaCorta(otroFin)}).`);
    }
  }
  const e = sinAsistenciasHuerfanas(
    reacomodarCiclos({ ...estado, ciclos: estado.ciclos.map((c) => (c.id === cicloId ? nuevo : c)) }), ciclo.alumnoId);
  return { estado: e, ciclo: e.ciclos.find((c) => c.id === cicloId) };
}
