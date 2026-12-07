// Pagos: un pago por ciclo, sin abonos parciales. Módulo puro.
// Pago: { id, cicloId, alumnoId, monto, medio: 'transferencia' | 'efectivo', fecha: 'YYYY-MM-DD' }
import { esFechaValida, fechaLocal, mesDe } from './fechas.js';
import { suspendidosDe, estadoPago, primerJuevesEfectivo, ultimoJueves } from './ciclos.js';

export const MEDIOS = ['transferencia', 'efectivo'];
export const NOMBRE_MEDIO = { transferencia: 'Transferencia', efectivo: 'Efectivo' };

function nuevoId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function pagoDeCiclo(estado, cicloId) {
  return estado.pagos.find((p) => p.cicloId === cicloId);
}

// opts: { id, hoy } (para pruebas). La fecha por defecto es hoy y no puede ser futura.
export function registrarPago(estado, { cicloId, medio, fecha }, opts = {}) {
  const hoy = opts.hoy ?? fechaLocal();
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) throw new Error('No se encontró el ciclo.');
  if (ciclo.precio === 0) throw new Error('Este ciclo es gratis: no requiere pago.');
  if (pagoDeCiclo(estado, cicloId)) throw new Error('Este ciclo ya tiene un pago registrado.');
  if (!MEDIOS.includes(medio)) throw new Error('Elige el medio de pago: transferencia o efectivo.');
  const f = fecha ?? hoy;
  if (!esFechaValida(f)) throw new Error('La fecha del pago no es válida.');
  if (f > hoy) throw new Error('La fecha del pago no puede ser futura.');
  const pago = { id: opts.id ?? nuevoId(), cicloId, alumnoId: ciclo.alumnoId, monto: ciclo.precio, medio, fecha: f };
  return { estado: { ...estado, pagos: [...estado.pagos, pago] }, pago };
}

export function anularPago(estado, pagoId) {
  const pago = estado.pagos.find((p) => p.id === pagoId);
  if (!pago) throw new Error('No se encontró el pago.');
  return { estado: { ...estado, pagos: estado.pagos.filter((p) => p.id !== pagoId) }, pago };
}

// cobrado: pagos con fecha en `mes`, por medio. porCobrar: ciclos pendientes o vencidos a `hoy`, de alumnos activos.
export function totales(estado, { mes, hoy }) {
  const cobrado = { total: 0, transferencia: 0, efectivo: 0, cantidad: 0 };
  for (const p of estado.pagos) {
    if (mesDe(p.fecha) !== mes) continue;
    cobrado.total += p.monto;
    cobrado[p.medio] = (cobrado[p.medio] ?? 0) + p.monto;
    cobrado.cantidad++;
  }
  const susp = suspendidosDe(estado);
  const activos = new Set(estado.alumnos.filter((a) => a.activo).map((a) => a.id));
  const porCobrar = { total: 0, cantidad: 0, vencidos: 0 };
  for (const c of estado.ciclos) {
    if (!activos.has(c.alumnoId)) continue;
    const ep = estadoPago(c, estado.pagos, hoy, susp);
    if (ep !== 'pendiente' && ep !== 'vencido') continue;
    porCobrar.total += c.precio;
    porCobrar.cantidad++;
    if (ep === 'vencido') porCobrar.vencidos++;
  }
  return { cobrado, porCobrar };
}

// Grupos en orden: vencido, pendiente, pagado, gratis.
// Vencidos y pendientes: solo alumnos activos, del primer jueves más antiguo al más nuevo (lo más urgente arriba).
// Pagados (por fecha de pago) y gratis (por primer jueves): del más reciente al más antiguo.
export const ORDEN_GRUPOS = ['vencido', 'pendiente', 'pagado', 'gratis'];

export function listarCiclosPorEstado(estado, hoy) {
  const susp = suspendidosDe(estado);
  const alumnos = new Map(estado.alumnos.map((a) => [a.id, a]));
  const grupos = Object.fromEntries(ORDEN_GRUPOS.map((k) => [k, []]));
  for (const ciclo of estado.ciclos) {
    const alumno = alumnos.get(ciclo.alumnoId);
    if (!alumno) continue;
    const ep = estadoPago(ciclo, estado.pagos, hoy, susp);
    if ((ep === 'vencido' || ep === 'pendiente') && !alumno.activo) continue;
    grupos[ep].push({
      ciclo,
      alumno,
      tipo: ciclo.tipo,
      primerJueves: primerJuevesEfectivo(ciclo, susp),
      ultimoJueves: ultimoJueves(ciclo, susp),
      monto: ciclo.precio,
      estado: ep,
      pago: pagoDeCiclo(estado, ciclo.id) ?? null
    });
  }
  const asc = (a, b) => a.primerJueves.localeCompare(b.primerJueves) || a.alumno.nombre.localeCompare(b.alumno.nombre, 'es');
  grupos.vencido.sort(asc);
  grupos.pendiente.sort(asc);
  grupos.pagado.sort((a, b) => b.pago.fecha.localeCompare(a.pago.fecha) || b.primerJueves.localeCompare(a.primerJueves));
  grupos.gratis.sort((a, b) => -asc(a, b));
  return ORDEN_GRUPOS.map((k) => ({ estado: k, items: grupos[k] }));
}
