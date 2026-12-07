// Ciclos en el detalle del alumno: ciclo actual, historial y formulario "Nuevo ciclo".
import { h, toast, mostrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import {
  TIPOS, crearCiclo, ciclosDeAlumno, resumenCiclo, calendarioCiclo, estadoPago, suspendidosDe,
  ultimoJueves, primerJuevesEfectivo, inicioSugerido, etiquetaClase, otorgarRecuperacion, quitarRecuperacion
} from '../logic/ciclos.js';
import { asistenciaDe } from '../logic/asistencia.js';
import { fechaLocal, fechaCorta, fechaLarga, sumarDias, proximoJueves } from '../logic/fechas.js';
import { formatearMonto } from '../logic/montos.js';
import { chipPago } from './chips.js';
import { abrirRegistrarPago, abrirDetallePago } from './pagos.js';
import { pagoDeCiclo } from '../logic/pagos.js';

export { chipPago };

const MARCA = { confirmado: '✓', no_asiste: '✗', justificado: 'J' };
const precioTexto = (n) => (n === 0 ? 'Gratis' : formatearMonto(n));
// Rango de un ciclo: "03/12 – 24/12", o una sola fecha si es de una clase.
export const rango = (a, b) => (a === b ? fechaCorta(a) : `${fechaCorta(a)} – ${fechaCorta(b)}`);

// Texto corto para la lista de alumnos.
export function etiquetaLista(estado, alumnoId, hoy) {
  const r = resumenCiclo(estado, alumnoId, hoy);
  if (!r) return 'Sin ciclo';
  if (r.tipo === 'proximo') return `Empieza ${fechaCorta(r.inicio)}`;
  return etiquetaClase(r.ciclo, r.n, r.total);
}

// Nodos para el detalle del alumno. volver(): reabre el detalle.
export function seccionCiclos(alumno, { volver } = {}) {
  const estado = storage.obtener();
  const hoy = fechaLocal();
  const susp = suspendidosDe(estado);
  const r = resumenCiclo(estado, alumno.id, hoy);
  const nodos = [];

  if (r) {
    const c = r.ciclo;
    const titulo = r.tipo === 'vigente' ? 'Ciclo actual' : 'Próximo ciclo';
    const detalle = r.tipo === 'vigente'
      ? `${TIPOS[c.tipo].nombre} · ${etiquetaClase(c, r.n, r.total)}`
      : `${TIPOS[c.tipo].nombre} · empieza el ${fechaCorta(r.inicio)}`;
    nodos.push(h('section', { class: 'bloque' },
      h('h3', {}, titulo),
      h('div', { class: 'bloque__fila' }, h('span', {}, detalle), chipPago(estadoPago(c, estado.pagos, hoy, susp))),
      botonPago(estado, c, hoy, susp, volver),
      h('ul', { class: 'fechas', 'aria-label': 'Jueves del ciclo' },
        calendarioCiclo(c, susp).map((j) => {
          const asis = j.suspendida ? null : asistenciaDe(estado, alumno.id, j.fecha);
          const marca = MARCA[asis?.estado];
          if (asis?.estado === 'justificado') {
            return h('li', {}, h('button', {
              type: 'button', class: 'fecha fecha--boton' + (j.fecha === hoy ? ' fecha--hoy' : ''),
              'aria-label': `${fechaCorta(j.fecha)}, justificado. Ver nota`,
              onclick: () => toast(`Justificado el ${fechaCorta(j.fecha)}: ${asis.nota}`, 6000)
            }, fechaCorta(j.fecha), h('span', { class: 'fecha__marca' }, ' J')));
          }
          return h('li', { class: 'fecha' + (j.suspendida ? ' fecha--suspendida' : '') + (j.fecha === hoy ? ' fecha--hoy' : '') },
            j.suspendida ? h('s', { 'aria-label': `${fechaCorta(j.fecha)} suspendido` }, fechaCorta(j.fecha)) : fechaCorta(j.fecha),
            marca ? h('span', { class: 'fecha__marca' }, ' ' + marca) : null);
        })
      ),
      c.tipo === 'ciclo4' ? bloqueRecuperacion(c, alumno, volver) : null
    ));
  } else {
    nodos.push(h('section', { class: 'bloque' }, h('h3', {}, 'Ciclo actual'), h('p', { class: 'nota' }, 'Sin ciclo activo.')));
  }

  const otros = ciclosDeAlumno(estado, alumno.id).filter((c) => c.id !== r?.ciclo.id).reverse();
  if (otros.length) {
    nodos.push(h('section', { class: 'bloque' },
      h('h3', {}, 'Otros ciclos'),
      h('ul', { class: 'historial' }, otros.map((c) => h('li', {},
        h('span', {}, `${TIPOS[c.tipo].nombre} · ${rango(primerJuevesEfectivo(c, susp), ultimoJueves(c, susp))}`),
        h('span', { class: 'historial__acciones' }, chipPago(estadoPago(c, estado.pagos, hoy, susp)), botonPago(estado, c, hoy, susp, volver, true))
      )))
    ));
  }
  return nodos;
}

// Recuperaciones del ciclo (solo ciclo de 4 clases): lista y botones.
function bloqueRecuperacion(ciclo, alumno, volver) {
  const recs = ciclo.recuperaciones ?? [];
  const manuales = recs.filter((r) => !r.asistenciaId);
  return h('div', { class: 'recuperacion' },
    recs.length ? h('ul', { class: 'recuperaciones', 'aria-label': 'Recuperaciones' },
      recs.map((r) => h('li', {}, (r.asistenciaId ? `Justificado el ${fechaCorta(r.fecha)}` : `Recuperación otorgada el ${fechaCorta(r.fecha)}`) + (r.motivo ? ` · ${r.motivo}` : '')))) : null,
    h('div', { class: 'recuperacion__acciones' },
      h('button', { type: 'button', class: 'btn-chico', onclick: () => abrirOtorgarRecuperacion(ciclo, alumno, volver) }, 'Otorgar recuperación'),
      manuales.length ? h('button', {
        type: 'button', class: 'btn-chico', onclick: () => {
          try {
            storage.actualizar((e) => quitarRecuperacion(e, ciclo.id));
            toast('Recuperación quitada.');
            volver?.();
          } catch (err) {
            toast(err.message, 6000);
          }
        }
      }, 'Quitar la última') : null
    )
  );
}

function abrirOtorgarRecuperacion(ciclo, alumno, volver) {
  const motivo = h('input', { id: 'f-motivo', type: 'text', maxlength: '120', autocapitalize: 'sentences', enterkeyhint: 'done' });
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const form = h('form', { novalidate: true },
    h('p', {}, `Se agrega una clase extra al final del ciclo de ${alumno.nombre}. Si choca con su ciclo siguiente, ese se corre una semana.`),
    h('div', { class: 'campo' }, h('label', { for: 'f-motivo' }, 'Motivo', h('span', { class: 'opcional' }, ' (opcional)')), motivo),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, 'Otorgar')
    )
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const r = storage.actualizar((est) => otorgarRecuperacion(est, ciclo.id, { motivo: motivo.value }));
      const fin = ultimoJueves(r.ciclo, suspendidosDe(storage.obtener()));
      toast(`Recuperación otorgada: el ciclo ahora termina el ${fechaCorta(fin)}.`);
      volver?.();
    } catch (err) {
      error.textContent = err.message;
    }
  });
  mostrarHoja(tituloHoja('Otorgar recuperación'), form);
  motivo.focus();
}

function botonPago(estado, ciclo, hoy, susp, volver, chico = false) {
  const ep = estadoPago(ciclo, estado.pagos, hoy, susp);
  if (ep === 'gratis') return null;
  const clase = chico ? 'btn-chico' : 'btn';
  if (ep === 'pagado') {
    const pago = pagoDeCiclo(estado, ciclo.id);
    return h('button', { type: 'button', class: clase, onclick: () => abrirDetallePago(pago.id, { volver }) }, 'Ver pago');
  }
  return h('button', { type: 'button', class: clase + (chico ? '' : ' btn--primario'), onclick: () => abrirRegistrarPago(ciclo.id, { volver }) }, 'Registrar pago');
}

// Formulario "Nuevo ciclo". volver(): regresa al detalle.
export function abrirNuevoCiclo(alumno, volver) {
  const estado = storage.obtener();
  const hoy = fechaLocal();
  const susp = suspendidosDe(estado);
  const sugerido = inicioSugerido(estado, alumno.id, hoy, proximoJueves(hoy));
  const opciones = [];
  for (let f = sumarDias(sugerido, -28); f <= sumarDias(sugerido, 84); f = sumarDias(f, 7)) {
    opciones.push(h('option', { value: f, selected: f === sugerido }, fechaLarga(f) + (susp.has(f) ? ' (suspendido)' : '')));
  }
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const form = h('form', { novalidate: true },
    h('fieldset', { class: 'opciones' },
      h('legend', {}, 'Tipo'),
      Object.entries(TIPOS).map(([tipo, def], i) => h('label', { class: 'opcion' },
        h('input', { type: 'radio', name: 'tipo', value: tipo, checked: i === 0 }),
        h('span', { class: 'opcion__texto' }, def.nombre),
        h('span', { class: 'opcion__precio' }, precioTexto(estado.config[def.precio]))
      ))
    ),
    h('div', { class: 'campo' },
      h('label', { for: 'f-inicio' }, 'Primer jueves'),
      h('select', { id: 'f-inicio', name: 'inicio' }, opciones)
    ),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, 'Crear ciclo')
    )
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const tipo = form.querySelector('input[name="tipo"]:checked').value;
    const fechaInicio = form.querySelector('#f-inicio').value;
    try {
      storage.actualizar((est) => crearCiclo(est, { alumnoId: alumno.id, tipo, fechaInicio }));
      toast(`${TIPOS[tipo].nombre} creado para ${alumno.nombre}.`);
      volver();
    } catch (err) {
      error.textContent = err.message;
    }
  });
  mostrarHoja(tituloHoja(`Nuevo ciclo · ${alumno.nombre}`), form);
}
