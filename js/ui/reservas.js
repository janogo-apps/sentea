// Hoja "Reservar clase de prueba" (desde Hoy).
import { h, toast, mostrarHoja, cerrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import { reservarPrueba } from '../logic/reservas.js';
import { ErrorValidacion } from '../logic/alumnos.js';
import { suspendidosDe } from '../logic/ciclos.js';
import { fechaLarga, sumarDias } from '../logic/fechas.js';

function campo(id, etiqueta, attrs, opcional = false) {
  return h('div', { class: 'campo' },
    h('label', { for: id }, etiqueta, opcional ? h('span', { class: 'opcional' }, ' (opcional)') : null),
    h('input', { id, 'aria-describedby': `${id}-error`, ...attrs }),
    h('span', { class: 'campo__error', id: `${id}-error` })
  );
}

// fecha: jueves propuesto (el mostrado en Hoy). alTerminar(fecha): por ejemplo, ir a ese jueves.
export function abrirReservaPrueba(fecha, { alTerminar } = {}) {
  const susp = suspendidosDe(storage.obtener());
  const opciones = [];
  for (let f = sumarDias(fecha, -28); f <= sumarDias(fecha, 84); f = sumarDias(f, 7)) {
    if (!susp.has(f)) opciones.push(h('option', { value: f, selected: f === fecha }, fechaLarga(f)));
  }
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const form = h('form', { novalidate: true },
    h('p', { class: 'nota' }, 'La clase de prueba es gratis. Se crea el alumno (o se usa el que ya tenga ese teléfono) con su clase ese jueves.'),
    campo('r-nombre', 'Nombre', { type: 'text', autocomplete: 'name', autocapitalize: 'words', enterkeyhint: 'next' }),
    campo('r-telefono', 'Teléfono', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', enterkeyhint: 'next', value: '+56 9 ' }),
    campo('r-correo', 'Correo', { type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false' }, true),
    h('div', { class: 'campo' }, h('label', { for: 'r-fecha' }, 'Jueves'), h('select', { id: 'r-fecha' }, opciones)),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, 'Reservar')
    )
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    for (const k of ['nombre', 'telefono', 'correo']) {
      form.querySelector(`#r-${k}`).removeAttribute('aria-invalid');
      form.querySelector(`#r-${k}-error`).textContent = '';
    }
    error.textContent = '';
    const datos = {
      nombre: form.querySelector('#r-nombre').value,
      telefono: form.querySelector('#r-telefono').value,
      correo: form.querySelector('#r-correo').value,
      fecha: form.querySelector('#r-fecha').value
    };
    try {
      const r = storage.actualizar((est) => reservarPrueba(est, datos));
      cerrarHoja();
      toast([`Clase de prueba reservada para ${r.alumno.nombre} el ${fechaLarga(datos.fecha).toLowerCase()}.`, ...r.advertencias].join(' '), r.advertencias.length ? 6000 : 3500);
      alTerminar?.(datos.fecha);
    } catch (err) {
      if (!(err instanceof ErrorValidacion)) { error.textContent = err.message; return; }
      let primero;
      for (const [k, msg] of Object.entries(err.campos)) {
        const input = form.querySelector(`#r-${k}`);
        input.setAttribute('aria-invalid', 'true');
        form.querySelector(`#r-${k}-error`).textContent = msg;
        primero ??= input;
      }
      primero?.focus();
    }
  });
  mostrarHoja(tituloHoja('Reservar clase de prueba'), form);
  form.querySelector('#r-nombre').focus();
}
