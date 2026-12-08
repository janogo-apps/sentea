// Ciclos en el detalle del alumno: ciclo actual, historial y formulario "Nuevo ciclo".
import { h, toast, mostrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import {
  TIPOS, crearCiclo, ciclosDeAlumno, resumenCiclo, estadoPago, suspendidosDe,
  ultimoJueves, primerJuevesEfectivo, inicioSugerido, etiquetaClase, otorgarRecuperacion, quitarRecuperacion,
  editarCiclo, eliminarCiclo, puedeEditar, puedeEliminar
} from '../logic/ciclos.js';
import { fechaLocal, fechaCorta, fechaLarga, sumarDias, proximoJueves, diaMesCorto } from '../logic/fechas.js';
import { clasesConsumidas, estadoPorFecha } from '../logic/progreso.js';
import { formatearMonto } from '../logic/montos.js';
import { chipPago } from './chips.js';
import { abrirRegistrarPago, abrirDetallePago } from './pagos.js';
import { pagoDeCiclo } from '../logic/pagos.js';
import { abrirMarcar } from './asistencia.js';

export { chipPago };

const MARCA = { confirmado: '✓', no_asiste: '✗', justificado: 'J' };
const NOMBRE_ESTADO = { confirmado: 'confirmado', no_asiste: 'no asiste', justificado: 'justificado', sin_confirmar: 'sin confirmar', suspendido: 'suspendido' };

// "Lleva N de M" (ciclo de 4) o el tipo (clase suelta o de prueba).
// ahora: Date (cuenta la hora de la clase del jueves de hoy).
function progresoTexto(estado, ciclo, ahora = new Date()) {
  if (ciclo.tipo !== 'ciclo4') return etiquetaClase(ciclo);
  const { consumidas, total } = clasesConsumidas(estado, ciclo.id, ahora);
  return `Lleva ${consumidas} de ${total}`;
}
const precioTexto = (n) => (n === 0 ? 'Gratis' : formatearMonto(n));
// Rango de un ciclo: "03/12 – 24/12", o una sola fecha si es de una clase.
export const rango = (a, b) => (a === b ? fechaCorta(a) : `${fechaCorta(a)} – ${fechaCorta(b)}`);

// Texto corto para la lista de alumnos.
export function etiquetaLista(estado, alumnoId, hoy) {
  const r = resumenCiclo(estado, alumnoId, hoy);
  if (!r) return 'Sin ciclo';
  if (r.tipo === 'proximo') return `Empieza ${diaMesCorto(r.inicio)}`;
  return progresoTexto(estado, r.ciclo);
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
      ? (c.tipo === 'ciclo4' ? `${TIPOS[c.tipo].nombre} · ${progresoTexto(estado, c)}` : `${TIPOS[c.tipo].nombre} · jueves ${diaMesCorto(r.inicio ?? c.fechaInicio)}`)
      : `${TIPOS[c.tipo].nombre} · Empieza el jueves ${diaMesCorto(r.inicio)}`;
    nodos.push(h('section', { class: 'bloque' },
      h('h3', {}, titulo),
      h('div', { class: 'bloque__fila' }, h('span', {}, detalle), chipPago(estadoPago(c, estado.pagos, hoy, susp))),
      botonPago(estado, c, hoy, susp, volver),
      chipsFechas(estado, c, hoy, alumno, volver),
      c.tipo === 'ciclo4' ? bloqueRecuperacion(c, alumno, volver) : null,
      accionesCiclo(c, alumno, volver)
    ));
  } else {
    nodos.push(h('section', { class: 'bloque' }, h('h3', {}, 'Ciclo actual'), h('p', { class: 'nota' }, 'Sin ciclo activo.')));
  }

  const otros = ciclosDeAlumno(estado, alumno.id).filter((c) => c.id !== r?.ciclo.id).reverse();
  if (otros.length) {
    nodos.push(h('section', { class: 'bloque' },
      h('h3', {}, 'Otros ciclos'),
      h('ul', { class: 'historial' }, otros.map((c) => h('li', { class: 'historial__item' },
        h('span', {}, `${TIPOS[c.tipo].nombre} · ${rango(primerJuevesEfectivo(c, susp), ultimoJueves(c, susp))}`),
        h('span', { class: 'historial__acciones' }, chipPago(estadoPago(c, estado.pagos, hoy, susp)), botonPago(estado, c, hoy, susp, volver, true)),
        accionesCiclo(c, alumno, volver)
      )))
    ));
  }
  return nodos;
}

// Chips de los jueves del ciclo, con el color y la marca de su estado, y una leyenda.
// Cada jueves no suspendido es un botón que abre la hoja para marcar su asistencia.
function chipsFechas(estado, ciclo, hoy, alumno, volver) {
  const fechas = estadoPorFecha(estado, ciclo.id);
  const presentes = new Set(fechas.map((j) => j.estado));
  const chips = fechas.map((j) => {
    const clase = `fecha fecha--${j.estado}` + (j.fecha === hoy ? ' fecha--hoy' : '');
    const etiqueta = `${fechaCorta(j.fecha)}, ${NOMBRE_ESTADO[j.estado]}`;
    const marca = MARCA[j.estado] ? h('span', { class: 'fecha__marca', 'aria-hidden': 'true' }, ' ' + MARCA[j.estado]) : null;
    if (j.estado === 'suspendido') {
      return h('li', { class: clase, 'data-estado': j.estado, 'aria-label': etiqueta }, h('s', {}, fechaCorta(j.fecha)));
    }
    return h('li', {}, h('button', {
      type: 'button', class: clase + ' fecha--boton', 'data-estado': j.estado, 'data-fecha': j.fecha,
      'aria-label': `${etiqueta}. Marcar asistencia`,
      onclick: () => abrirMarcar(alumno, j.fecha, { volver })
    }, fechaCorta(j.fecha), marca));
  });
  const leyenda = [
    ['confirmado', '✓ confirmado'], ['no_asiste', '✗ no asiste'], ['justificado', 'J justificado'],
    ['suspendido', 'tachado: suspendido']
  ].filter(([e]) => presentes.has(e)).map(([e, t]) => h('span', { class: `leyenda__item leyenda__item--${e}` }, t));
  return [
    h('ul', { class: 'fechas', 'aria-label': 'Jueves del ciclo' }, chips),
    h('p', { class: 'leyenda' }, leyenda, h('span', { class: 'leyenda__item' }, 'Toca una fecha para marcar la asistencia.'))
  ];
}

// ---------- Editar y eliminar ciclo ----------
function accionesCiclo(ciclo, alumno, volver) {
  return h('div', { class: 'ciclo__acciones' },
    h('button', { type: 'button', class: 'btn-chico', onclick: () => intentarEditar(ciclo, alumno, volver) }, 'Editar ciclo'),
    h('button', { type: 'button', class: 'btn-chico btn-chico--peligro', onclick: () => confirmarEliminar(ciclo, alumno, volver) }, 'Eliminar ciclo'));
}

// Hoja que explica por qué no se puede y ofrece el camino (ver pago para anularlo, o eliminar).
function noSePuede(titulo, motivo, ciclo, alumno, volver, { ofrecerEliminar }) {
  const estado = storage.obtener();
  const pago = pagoDeCiclo(estado, ciclo.id);
  mostrarHoja(
    tituloHoja(titulo),
    h('p', {}, motivo),
    h('div', { class: 'acciones acciones--columna' },
      pago ? h('button', { type: 'button', class: 'btn btn--primario', onclick: () => abrirDetallePago(pago.id, { volver }) }, 'Ver pago') : null,
      ofrecerEliminar && !pago ? h('button', { type: 'button', class: 'btn btn--peligro', onclick: () => confirmarEliminar(ciclo, alumno, volver) }, 'Eliminar ciclo') : null,
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Volver')
    )
  );
}

function intentarEditar(ciclo, alumno, volver) {
  const p = puedeEditar(storage.obtener(), ciclo.id);
  if (!p.ok) return noSePuede('No se puede editar este ciclo', p.motivo, ciclo, alumno, volver, { ofrecerEliminar: true });
  abrirNuevoCiclo(alumno, volver, ciclo);
}

function confirmarEliminar(ciclo, alumno, volver) {
  const estado = storage.obtener();
  const p = puedeEliminar(estado, ciclo.id);
  if (!p.ok) return noSePuede('No se puede eliminar este ciclo', p.motivo, ciclo, alumno, volver, { ofrecerEliminar: false });
  const susp = suspendidosDe(estado);
  const borra = [
    p.asistencias ? `${p.asistencias} ${p.asistencias === 1 ? 'asistencia marcada' : 'asistencias marcadas'}` : null,
    p.recuperaciones ? `${p.recuperaciones} ${p.recuperaciones === 1 ? 'recuperación' : 'recuperaciones'}` : null
  ].filter(Boolean);
  const error = h('p', { class: 'campo__error', role: 'alert' });
  mostrarHoja(
    tituloHoja('¿Eliminar este ciclo?'),
    h('p', {}, `${TIPOS[ciclo.tipo].nombre} de ${alumno.nombre} · ${rango(primerJuevesEfectivo(ciclo, susp), ultimoJueves(ciclo, susp))}.`),
    h('p', {}, borra.length ? `También se borran: ${borra.join(' y ')}.` : 'No tiene asistencias ni recuperaciones.'),
    h('p', { class: 'nota' }, 'Si tiene un ciclo siguiente que se había corrido, vuelve a su fecha pedida. No se puede deshacer.'),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Cancelar'),
      h('button', {
        type: 'button', class: 'btn btn--peligro btn--primario', onclick: () => {
          try {
            storage.actualizar((e) => eliminarCiclo(e, ciclo.id));
          } catch (err) {
            error.textContent = err.message;
            return;
          }
          toast('Ciclo eliminado.');
          volver?.();
        }
      }, 'Eliminar')
    )
  );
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

// Formulario "Nuevo ciclo" (o "Editar ciclo" si recibe ciclo). volver(): regresa al detalle.
export function abrirNuevoCiclo(alumno, volver, ciclo = null) {
  const estado = storage.obtener();
  const hoy = fechaLocal();
  const susp = suspendidosDe(estado);
  const sugerido = ciclo ? ciclo.fechaInicio : inicioSugerido(estado, alumno.id, hoy, proximoJueves(hoy));
  const opciones = [];
  for (let f = sumarDias(sugerido, -28); f <= sumarDias(sugerido, 84); f = sumarDias(f, 7)) {
    opciones.push(h('option', { value: f, selected: f === sugerido }, fechaLarga(f) + (susp.has(f) ? ' (suspendido)' : '')));
  }
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const form = h('form', { novalidate: true },
    h('fieldset', { class: 'opciones' },
      h('legend', {}, 'Tipo'),
      Object.entries(TIPOS).map(([tipo, def], i) => h('label', { class: 'opcion' },
        h('input', { type: 'radio', name: 'tipo', value: tipo, checked: ciclo ? tipo === ciclo.tipo : i === 0 }),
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
      h('button', { type: 'submit', class: 'btn btn--primario' }, ciclo ? 'Guardar cambios' : 'Crear ciclo')
    )
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const tipo = form.querySelector('input[name="tipo"]:checked').value;
    const fechaInicio = form.querySelector('#f-inicio').value;
    try {
      if (ciclo) {
        storage.actualizar((est) => editarCiclo(est, ciclo.id, { tipo, fechaInicio }));
        toast('Ciclo actualizado.');
      } else {
        storage.actualizar((est) => crearCiclo(est, { alumnoId: alumno.id, tipo, fechaInicio }));
        toast(`${TIPOS[tipo].nombre} creado para ${alumno.nombre}.`);
      }
      volver();
    } catch (err) {
      error.textContent = err.message;
    }
  });
  mostrarHoja(tituloHoja(`${ciclo ? 'Editar ciclo' : 'Nuevo ciclo'} · ${alumno.nombre}`), form);
}
