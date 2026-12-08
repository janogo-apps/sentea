// Pestaña Hoy: jueves mostrado, asistencia, alertas y suspensión.
import { h, toast, mostrarHoja, cerrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import { vistaJueves } from '../logic/hoy.js';
import { suspenderJueves, reactivarJueves } from '../logic/sesiones.js';
import { marcarAsistencia } from '../logic/asistencia.js';
import { fechaLocal, sumarDias, fechaLarga, fechaCorta, proximoJueves, diaMesCorto } from '../logic/fechas.js';
import { ultimoJueves, suspendidosDe } from '../logic/ciclos.js';
import { showTab } from './tabs.js';
import { chipPago } from './chips.js';
import { abrirRegistrarPago } from './pagos.js';
import { abrirReservaPrueba } from './reservas.js';
import { abrirDetalle } from './alumnos.js';

let fecha = null; // jueves mostrado; null = el de esta semana
const OPCIONES = [['confirmado', 'Confirmado'], ['no_asiste', 'No asiste'], ['justificado', 'Justificado']];
const CHIP_ALERTA = { pagar: 'chip chip--pendiente', vencido: 'chip chip--vencido', renovar: 'chip chip--salvia', sinCiclo: 'chip' };

export function iniciarHoy() {
  document.addEventListener('sentea:cambio', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  render();
}

// Lleva a la pestaña Hoy mostrando el jueves f (lo usa el aviso de confirmación).
export function irAJueves(f) {
  showTab('hoy');
  ir(f === proximoJueves(fechaLocal()) ? null : f);
}

function ir(nueva) {
  fecha = nueva;
  render();
  document.querySelector('main').scrollTop = 0;
}

function plural(n, uno, varios) {
  return `${n} ${n === 1 ? uno : varios}`;
}

function render() {
  const hoy = fechaLocal();
  const actual = proximoJueves(hoy);
  const f = fecha ?? actual;
  const v = vistaJueves(storage.obtener(), f, hoy);
  const anterior = sumarDias(f, -7);
  const siguiente = sumarDias(f, 7);

  const resumen = v.suspendido
    ? 'suspendida'
    : v.filas.length === 0
      ? 'sin alumnos'
      : [
        plural(v.conteo.confirmado, 'confirmado', 'confirmados'),
        `${v.conteo.no_asiste} ${v.conteo.no_asiste === 1 ? 'no asiste' : 'no asisten'}`,
        `${v.conteo.sin_confirmar} sin confirmar`,
        v.conteo.justificado ? plural(v.conteo.justificado, 'justificado', 'justificados') : null
      ].filter(Boolean).join(' · ');

  const nodos = [
    h('nav', { class: 'semana', 'aria-label': 'Cambiar de jueves' },
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Jueves anterior, ${fechaCorta(anterior)}`, onclick: () => ir(anterior) }, `‹ ${fechaCorta(anterior)}`),
      f !== actual ? h('button', { type: 'button', class: 'semana__hoy', onclick: () => ir(null) }, hoy === actual ? 'Volver a hoy' : 'Volver a este jueves') : h('span'),
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Jueves siguiente, ${fechaCorta(siguiente)}`, onclick: () => ir(siguiente) }, `${fechaCorta(siguiente)} ›`)
    ),
    h('div', {},
      h('h1', { id: 'h-hoy' }, fechaLarga(f)),
      h('p', { class: 'sub sub--pegado', id: 'hoy-conteo' }, `Clase de las 19:00 · ${resumen}`)
    )
  ];

  if (v.suspendido) {
    nodos.push(
      h('div', { class: 'aviso-salvia' }, h('strong', {}, 'Clase suspendida. '), 'Nadie pierde clase: el ciclo de cada alumno se corre una semana.'),
      h('button', { type: 'button', class: 'btn', onclick: () => reactivar(f) }, 'Reactivar')
    );
  } else {
    if (v.alertas.length) {
      nodos.push(h('section', { class: 'alertas', 'aria-label': 'Para hoy' },
        h('div', { class: 'alertas__titulo' }, 'Para hoy'),
        v.alertas.map((a) => h('button', { type: 'button', class: 'alerta', onclick: () => (a.tipo === 'pagar' || a.tipo === 'vencido' ? abrirRegistrarPago(a.cicloId) : abrirDetalle(a.alumnoId)) },
          h('span', { class: CHIP_ALERTA[a.tipo] }, a.etiqueta),
          h('span', { class: 'alerta__texto' }, a.texto)
        ))
      ));
    }
    if (v.filas.length === 0) nodos.push(h('div', { class: 'empty' }, 'Nadie tiene clase este jueves.'));
    // El número de clase es el de este jueves (no lo que lleva el alumno): se dice una vez arriba de la lista.
    if (v.filas.length) nodos.push(h('h2', { class: 'lista-titulo', id: 'hoy-lista-titulo' }, `Clases del jueves ${diaMesCorto(f)}`));
    for (const fila of v.filas) nodos.push(tarjetaAsistencia(fila, f));
    nodos.push(
      h('button', { type: 'button', class: 'btn', onclick: () => abrirReservaPrueba(f, { alTerminar: (fr) => ir(fr === actual ? null : fr) }) }, 'Reservar clase de prueba'),
      h('button', { type: 'button', class: 'btn', onclick: () => suspender(f) }, 'Suspender este jueves')
    );
  }
  document.getElementById('hoy').replaceChildren(...nodos);
}

function tarjetaAsistencia(fila, f) {
  return h('div', { class: 'asistencia' },
    h('div', { class: 'asistencia__fila' },
      h('button', { type: 'button', class: 'asistencia__nombre', onclick: () => abrirDetalle(fila.alumno.id) }, fila.alumno.nombre),
      h('span', { class: 'etiqueta' }, fila.etiqueta)
    ),
    fila.asistencia === 'justificado' ? h('p', { class: 'asistencia__nota' }, `Justificado: ${fila.nota}`) : null,
    h('div', {}, chipPago(fila.pago)),
    h('div', { class: 'asistencia__opciones', role: 'group', 'aria-label': `Asistencia de ${fila.alumno.nombre}` },
      OPCIONES.map(([valor, texto]) => {
        const on = fila.asistencia === valor;
        return h('button', {
          type: 'button', class: 'opcion-asistencia', 'aria-pressed': String(on),
          onclick: () => (valor === 'justificado' ? abrirJustificar(fila, f) : marcar(fila.alumno.id, f, on ? null : valor))
        }, texto);
      })
    )
  );
}

function marcar(alumnoId, f, valor) {
  try {
    storage.actualizar((e) => marcarAsistencia(e, { alumnoId, fecha: f, estado: valor }));
  } catch (err) {
    toast(err.message, 6000);
  }
}

// Hoja "Justificar": nota obligatoria. Si ya estaba justificado, permite cambiar la nota o quitarlo.
function abrirJustificar(fila, f) {
  const ya = fila.asistencia === 'justificado';
  const nota = h('textarea', { id: 'f-nota', rows: '3', maxlength: '200', autocapitalize: 'sentences', 'aria-describedby': 'f-nota-error' });
  nota.value = ya ? fila.nota : '';
  const error = h('p', { class: 'campo__error', id: 'f-nota-error', role: 'alert' });
  const guardar = (valor) => {
    try {
      storage.actualizar((e) => marcarAsistencia(e, { alumnoId: fila.alumno.id, fecha: f, estado: valor, nota: nota.value }));
    } catch (err) {
      error.textContent = err.message;
      if (valor) nota.focus();
      return;
    }
    cerrarHoja();
    if (valor && !ya) {
      const est = storage.obtener();
      const ciclo = est.ciclos.find((c) => c.id === fila.ciclo.id);
      toast(`Justificado. El ciclo de ${fila.alumno.nombre} ahora termina el ${fechaCorta(ultimoJueves(ciclo, suspendidosDe(est)))}.`, 5000);
    } else toast(valor ? 'Nota actualizada.' : 'Justificación quitada: el ciclo vuelve a su largo anterior.', 4000);
  };
  const form = h('form', { novalidate: true },
    h('p', {}, `${fila.alumno.nombre} no asiste el ${fechaLarga(f).toLowerCase()} con justificación: esta clase no se consume y su ciclo suma una clase al final.`),
    h('div', { class: 'campo' }, h('label', { for: 'f-nota' }, 'Nota (obligatoria)'), nota),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, ya ? 'Guardar nota' : 'Justificar')
    ),
    ya ? h('button', { type: 'button', class: 'btn btn--peligro', onclick: () => guardar(null) }, 'Quitar justificación') : null
  );
  form.addEventListener('submit', (e) => { e.preventDefault(); guardar('justificado'); });
  mostrarHoja(tituloHoja('Justificar inasistencia'), form);
  nota.focus();
}

function suspender(f) {
  let res;
  try {
    res = storage.actualizar((e) => suspenderJueves(e, f));
  } catch (err) {
    toast(err.message, 5000);
    return;
  }
  if (!res.requiereConfirmacion) {
    toast('Jueves suspendido. Los ciclos se corrieron una semana.');
    return;
  }
  mostrarHoja(
    tituloHoja(`¿Suspender el ${fechaLarga(f).toLowerCase()}?`),
    h('p', {}, `Este jueves ya tiene ${plural(res.asistencias, 'asistencia marcada', 'asistencias marcadas')}. Si lo suspendes, se borrarán.`),
    h('p', { class: 'nota' }, 'Nadie pierde clase: el ciclo de cada alumno se corre una semana.'),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cancelar'),
      h('button', {
        type: 'button', class: 'btn btn--peligro btn--primario', onclick: () => {
          try {
            storage.actualizar((e) => suspenderJueves(e, f, { confirmado: true }));
            cerrarHoja();
            toast('Jueves suspendido. Se borraron sus asistencias y los ciclos se corrieron una semana.', 5000);
          } catch (err) {
            toast(err.message, 5000);
          }
        }
      }, 'Suspender y borrar')
    )
  );
}

function reactivar(f) {
  try {
    storage.actualizar((e) => reactivarJueves(e, f));
    toast('Clase reactivada.');
  } catch (err) {
    toast(err.message, 5000);
  }
}
