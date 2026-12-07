// Datos de prueba (solo con ?demo=1). Alumnos y teléfonos ficticios, no reales.
import { agregarAlumno, buscarTelefonoDuplicado } from './logic/alumnos.js';
import { crearCiclo, suspendidosDe } from './logic/ciclos.js';
import { suspenderJueves } from './logic/sesiones.js';
import { marcarAsistencia } from './logic/asistencia.js';
import { registrarPago } from './logic/pagos.js';
import { reservarPrueba } from './logic/reservas.js';
import { otorgarRecuperacion } from './logic/ciclos.js';
import { proximoJueves, sumarDias } from './logic/fechas.js';

export const ALUMNOS_DEMO = [
  { nombre: 'Camila Rojas', telefono: '+56955550101', correo: 'camila@ejemplo.cl' },
  { nombre: 'Javiera Muñoz', telefono: '+56955550102', correo: 'javiera@ejemplo.cl' },
  { nombre: 'Martín Soto', telefono: '+56955550103', correo: '' },
  { nombre: 'Daniela Vera', telefono: '+56955550104', correo: 'daniela@ejemplo.cl' },
  { nombre: 'Sofía Lagos', telefono: '+56955550105', correo: '' },
  { nombre: 'Ignacio Bravo', telefono: '+56955550106', correo: 'ignacio@ejemplo.cl' }
];

// Se agrega con reservarPrueba (clase de prueba gratis en T0).
const PRUEBA_DEMO = { nombre: 'Valentina Pérez', telefono: '+56955550107', correo: '' };

// Escenario relativo al próximo jueves (T0), con el jueves T0-14 suspendido:
// Camila en su última clase (pagado), Martín en la 3 (pagado), Javiera en la 2 (pagado),
// Ignacio en la 2 sin pago (vencido), Daniela empieza en T0 sin pago (pendiente)
// Sofía sin ciclo en T0, con una clase suelta en T0+7, y Valentina con una clase de prueba gratis en T0.
// Asistencia con los 4 estados: confirmados, Martín no asiste en T0-7, Ignacio justificado en T0-7
// (su ciclo se alarga), Javiera ya confirmada para T0 y el resto "sin confirmar" (aviso en Hoy).
// Pagos en transferencia y efectivo, repartidos en dos meses (pagos 2 días antes de empezar, o hoy si eso es futuro).
const PLAN = {
  'Camila Rojas': { tipo: 'ciclo4', desde: -28, pagado: 'transferencia', asist: { '-28': 'confirmado', '-21': 'confirmado', '-7': 'confirmado' } },
  'Martín Soto': { tipo: 'ciclo4', desde: -21, pagado: 'efectivo', asist: { '-21': 'confirmado', '-7': 'no_asiste' } },
  'Javiera Muñoz': { tipo: 'ciclo4', desde: -7, pagado: 'transferencia', asist: { '-7': 'confirmado', '0': 'confirmado' } },
  'Ignacio Bravo': { tipo: 'ciclo4', desde: -7, pagado: false, asist: { '-7': { estado: 'justificado', nota: 'Control médico' } } },
  'Daniela Vera': { tipo: 'ciclo4', desde: 0, pagado: false, asist: {} },
  'Sofía Lagos': { tipo: 'suelta', desde: 7, pagado: 'efectivo', asist: {} }
};

export function cargarEscenarioDemo(estado, hoy) {
  let e = estado;
  for (const datos of ALUMNOS_DEMO) {
    if (!buscarTelefonoDuplicado(e, datos.telefono)) e = agregarAlumno(e, datos, { hoy: sumarDias(hoy, -60) }).estado;
  }
  const t0 = proximoJueves(hoy);
  const suspendido = sumarDias(t0, -14);
  if (!suspendidosDe(e).has(suspendido)) e = suspenderJueves(e, suspendido, { confirmado: true }).estado;

  for (const datos of ALUMNOS_DEMO) {
    const alumno = e.alumnos.find((a) => a.activo && a.telefono === datos.telefono);
    if (!alumno || e.ciclos.some((c) => c.alumnoId === alumno.id)) continue;
    const plan = PLAN[datos.nombre];
    const r = crearCiclo(e, { alumnoId: alumno.id, tipo: plan.tipo, fechaInicio: sumarDias(t0, plan.desde) });
    e = r.estado;
    if (plan.pagado) {
      const f = sumarDias(r.ciclo.fechaInicio, -2);
      e = registrarPago(e, { cicloId: r.ciclo.id, medio: plan.pagado, fecha: f < hoy ? f : hoy }, { hoy }).estado;
    }
    for (const [d, valor] of Object.entries(plan.asist)) {
      const { estado: est, nota } = typeof valor === 'string' ? { estado: valor } : valor;
      e = marcarAsistencia(e, { alumnoId: alumno.id, fecha: sumarDias(t0, Number(d)), estado: est, nota }).estado;
    }
  }
  // Reserva de prueba (Valentina) y una recuperación para Martín.
  if (!e.alumnos.some((a) => a.telefono === PRUEBA_DEMO.telefono)) {
    e = reservarPrueba(e, { ...PRUEBA_DEMO, fecha: t0 }, { hoy }).estado;
  }
  const martin = e.alumnos.find((a) => a.telefono === '+56955550103');
  const cicloMartin = martin && e.ciclos.find((c) => c.alumnoId === martin.id && c.tipo === 'ciclo4');
  if (cicloMartin && !(cicloMartin.extras > 0)) {
    e = otorgarRecuperacion(e, cicloMartin.id, { motivo: 'Viaje de trabajo', fecha: sumarDias(t0, -9) }).estado;
  }
  return { estado: e, advertencias: [] };
}
