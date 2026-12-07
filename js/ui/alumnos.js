// Pestaña Alumnos: lista, formulario, detalle.
import { h, toast } from './dom.js';
import * as storage from '../storage.js';
import {
  agregarAlumno, editarAlumno, desactivarAlumno, reactivarAlumno, listarAlumnos,
  formatearTelefono, normalizarTelefono, buscarTelefonoDuplicado, ErrorValidacion
} from '../logic/alumnos.js';
import { ALUMNOS_DEMO } from '../demo.js';

const $ = (id) => document.getElementById(id);
const hoja = () => $('hoja');

export function iniciarAlumnos() {
  $('btn-agregar').addEventListener('click', () => abrirFormulario());
  $('chk-inactivos').addEventListener('change', render);
  hoja().addEventListener('click', (e) => { if (e.target === hoja()) cerrarHoja(); });

  if (new URLSearchParams(location.search).get('demo') === '1') {
    const btn = $('btn-demo');
    btn.hidden = false;
    btn.addEventListener('click', cargarDemo);
  }
  render();
}

function render() {
  const estado = storage.obtener();
  const incluirInactivos = $('chk-inactivos').checked;
  const lista = listarAlumnos(estado, { incluirInactivos });
  const activos = estado.alumnos.filter((a) => a.activo).length;
  $('alumnos-sub').textContent = `${activos} ${activos === 1 ? 'activo' : 'activos'} · cada uno con su propio ciclo`;
  $('lista-alumnos').replaceChildren(...lista.map(tarjeta));
  const vacio = $('alumnos-vacio');
  vacio.hidden = lista.length > 0;
  vacio.textContent = estado.alumnos.length === 0
    ? 'Aún no hay alumnos. Toca «Agregar alumno» para crear el primero.'
    : 'No hay alumnos activos.';
}

function tarjeta(a) {
  const det = formatearTelefono(a.telefono) + (a.correo ? ` · ${a.correo}` : '');
  return h('li', {},
    h('button', { type: 'button', class: 'tarjeta' + (a.activo ? '' : ' tarjeta--inactiva'), onclick: () => abrirDetalle(a.id) },
      h('span', { class: 'tarjeta__fila' },
        h('span', { class: 'tarjeta__nombre' }, a.nombre),
        a.activo ? h('span', { class: 'etiqueta' }, 'Sin ciclo') : h('span', { class: 'chip' }, 'Inactivo')
      ),
      h('span', { class: 'tarjeta__det' }, det)
    )
  );
}

// ---------- Hoja ----------
function mostrarHoja(...contenido) {
  const d = hoja();
  d.replaceChildren(...contenido.filter((c) => c != null && c !== false));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

function cerrarHoja() {
  if (hoja().open) hoja().close();
}

function titulo(texto) {
  return h('h2', { id: 'hoja-titulo' }, texto);
}

// ---------- Formulario ----------
function campo({ id, etiqueta, opcional, ...attrs }) {
  return h('div', { class: 'campo' },
    h('label', { for: id }, etiqueta, opcional ? h('span', { class: 'opcional' }, ' (opcional)') : null),
    h('input', { id, name: id, 'aria-describedby': `${id}-error ${id}-aviso`, ...attrs }),
    h('span', { class: 'campo__error', id: `${id}-error` }),
    h('span', { class: 'campo__aviso', id: `${id}-aviso` })
  );
}

function abrirFormulario(alumno) {
  const form = h('form', { novalidate: true },
    campo({ id: 'f-nombre', etiqueta: 'Nombre', type: 'text', autocomplete: 'name', autocapitalize: 'words', enterkeyhint: 'next', value: alumno?.nombre ?? '' }),
    campo({ id: 'f-telefono', etiqueta: 'Teléfono', type: 'tel', inputmode: 'tel', autocomplete: 'tel', enterkeyhint: 'next', value: alumno ? formatearTelefono(alumno.telefono) : '+56 9 ' }),
    campo({ id: 'f-correo', etiqueta: 'Correo', opcional: true, type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', value: alumno?.correo ?? '' }),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: () => (alumno ? abrirDetalle(alumno.id) : cerrarHoja()) }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, 'Guardar')
    )
  );

  const tel = form.querySelector('#f-telefono');
  const revisarDuplicado = () => {
    const n = normalizarTelefono(tel.value);
    const otro = n && buscarTelefonoDuplicado(storage.obtener(), n, alumno?.id);
    form.querySelector('#f-telefono-aviso').textContent = otro ? `Ojo: ${otro.nombre} ya tiene este teléfono.` : '';
  };
  tel.addEventListener('input', revisarDuplicado);
  revisarDuplicado();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const datos = {
      nombre: form.querySelector('#f-nombre').value,
      telefono: tel.value,
      correo: form.querySelector('#f-correo').value
    };
    for (const k of ['nombre', 'telefono', 'correo']) {
      form.querySelector(`#f-${k}`).removeAttribute('aria-invalid');
      form.querySelector(`#f-${k}-error`).textContent = '';
    }
    try {
      const res = storage.actualizar((est) => (alumno ? editarAlumno(est, alumno.id, datos) : agregarAlumno(est, datos)));
      render();
      if (alumno) abrirDetalle(alumno.id); else cerrarHoja();
      toast([alumno ? 'Cambios guardados.' : 'Alumno agregado.', ...res.advertencias].join(' '), res.advertencias.length ? 5000 : 3000);
    } catch (err) {
      if (!(err instanceof ErrorValidacion)) { toast(err.message, 5000); return; }
      let primero;
      for (const [k, msg] of Object.entries(err.campos)) {
        const input = form.querySelector(`#f-${k}`);
        input.setAttribute('aria-invalid', 'true');
        form.querySelector(`#f-${k}-error`).textContent = msg;
        primero ??= input;
      }
      primero?.focus();
    }
  });

  mostrarHoja(titulo(alumno ? 'Editar alumno' : 'Agregar alumno'), form);
  if (!alumno) form.querySelector('#f-nombre').focus();
}

// ---------- Detalle ----------
function abrirDetalle(id) {
  const a = storage.obtener().alumnos.find((x) => x.id === id);
  if (!a) return cerrarHoja();
  const [y, m, d] = a.creado.split('-');
  mostrarHoja(
    titulo(a.nombre),
    a.activo ? null : h('p', {}, h('span', { class: 'chip' }, 'Inactivo')),
    h('dl', { class: 'ficha' },
      h('dt', {}, 'Teléfono'), h('dd', {}, h('a', { href: `tel:${a.telefono}` }, formatearTelefono(a.telefono))),
      h('dt', {}, 'Correo'), h('dd', {}, a.correo || '—'),
      h('dt', {}, 'Ciclo'), h('dd', {}, 'Sin ciclo'),
      h('dt', {}, 'Alta'), h('dd', {}, `${d}-${m}-${y}`)
    ),
    h('div', { class: 'acciones acciones--columna' },
      h('button', { type: 'button', class: 'btn btn--primario', onclick: () => abrirFormulario(a) }, 'Editar'),
      a.activo
        ? h('button', { type: 'button', class: 'btn btn--peligro', onclick: () => confirmarDesactivar(a) }, 'Desactivar')
        : h('button', { type: 'button', class: 'btn', onclick: () => reactivar(a) }, 'Reactivar'),
      h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cerrar')
    )
  );
}

function confirmarDesactivar(a) {
  mostrarHoja(
    titulo(`¿Desactivar a ${a.nombre}?`),
    h('p', {}, 'Dejará de aparecer en la lista de activos. Sus datos se conservan y puedes reactivarlo cuando quieras.'),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: () => abrirDetalle(a.id) }, 'Cancelar'),
      h('button', {
        type: 'button', class: 'btn btn--peligro btn--primario', onclick: () => {
          ejecutar(() => storage.actualizar((est) => desactivarAlumno(est, a.id)), `${a.nombre} quedó inactivo.`);
          cerrarHoja();
        }
      }, 'Desactivar')
    )
  );
}

function reactivar(a) {
  const res = ejecutar(() => storage.actualizar((est) => reactivarAlumno(est, a.id)), `${a.nombre} está activo otra vez.`);
  if (res) abrirDetalle(a.id);
}

function ejecutar(fn, mensaje) {
  try {
    const res = fn();
    render();
    toast([mensaje, ...(res.advertencias ?? [])].join(' '), res.advertencias?.length ? 5000 : 3000);
    return res;
  } catch (err) {
    toast(err.message, 5000);
    return null;
  }
}

// ---------- Datos de prueba (?demo=1) ----------
function cargarDemo() {
  ejecutar(() => storage.actualizar((est) => {
    let estado = est;
    let n = 0;
    for (const datos of ALUMNOS_DEMO) {
      if (buscarTelefonoDuplicado(estado, datos.telefono)) continue;
      estado = agregarAlumno(estado, datos).estado;
      n++;
    }
    return { estado, advertencias: n ? [] : ['Ya estaban cargados.'] };
  }), 'Datos de prueba cargados.');
}
