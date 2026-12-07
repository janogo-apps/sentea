// Ciclos en el detalle del alumno: ciclo actual, historial y formulario "Nuevo ciclo".
import { h, toast, mostrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import {
  TIPOS, crearCiclo, ciclosDeAlumno, resumenCiclo, calendarioCiclo, estadoPago, suspendidosDe,
  ultimoJueves, primerJuevesEfectivo, inicioSugerido, etiquetaClase
} from '../logic/ciclos.js';
import { asistenciaDe } from '../logic/asistencia.js';
import { fechaLocal, fechaCorta, fechaLarga, sumarDias, proximoJueves } from '../logic/fechas.js';
import { formatearMonto } from '../logic/montos.js';

export const PAGO = {
  pagado: { texto: 'Pagado', clase: 'chip chip--pagado' },
  pendiente: { texto: 'Pendiente', clase: 'chip chip--pendiente' },
  vencido: { texto: 'Vencido', clase: 'chip chip--vencido' }
};
const MARCA = { asistio: '✓', falto: '✗', aviso: 'avisó' };

export function chipPago(estadoPagoCiclo) {
  const p = PAGO[estadoPagoCiclo];
  return h('span', { class: p.clase }, p.texto);
}

// Texto corto para la lista de alumnos.
export function etiquetaLista(estado, alumnoId, hoy) {
  const r = resumenCiclo(estado, alumnoId, hoy);
  if (!r) return 'Sin ciclo';
  if (r.tipo === 'proximo') return `Empieza ${fechaCorta(r.inicio)}`;
  return etiquetaClase(r.ciclo, r.n, r.total);
}

// Nodos para el detalle del alumno.
export function seccionCiclos(alumno) {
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
      h('ul', { class: 'fechas', 'aria-label': 'Jueves del ciclo' },
        calendarioCiclo(c, susp).map((j) => {
          const marca = j.suspendida ? null : MARCA[asistenciaDe(estado, alumno.id, j.fecha)?.estado];
          return h('li', { class: 'fecha' + (j.suspendida ? ' fecha--suspendida' : '') + (j.fecha === hoy ? ' fecha--hoy' : '') },
            j.suspendida ? h('s', { 'aria-label': `${fechaCorta(j.fecha)} suspendido` }, fechaCorta(j.fecha)) : fechaCorta(j.fecha),
            marca ? h('span', { class: 'fecha__marca' }, ' ' + marca) : null);
        })
      )
    ));
  } else {
    nodos.push(h('section', { class: 'bloque' }, h('h3', {}, 'Ciclo actual'), h('p', { class: 'nota' }, 'Sin ciclo activo.')));
  }

  const otros = ciclosDeAlumno(estado, alumno.id).filter((c) => c.id !== r?.ciclo.id).reverse();
  if (otros.length) {
    nodos.push(h('section', { class: 'bloque' },
      h('h3', {}, 'Otros ciclos'),
      h('ul', { class: 'historial' }, otros.map((c) => h('li', {},
        h('span', {}, `${TIPOS[c.tipo].nombre} · ${fechaCorta(primerJuevesEfectivo(c, susp))} – ${fechaCorta(ultimoJueves(c, susp))}`),
        chipPago(estadoPago(c, estado.pagos, hoy, susp))
      )))
    ));
  }
  return nodos;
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
        h('span', { class: 'opcion__precio' }, formatearMonto(estado.config[def.precio]))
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
