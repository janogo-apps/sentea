// Hojas para marcar la asistencia de un alumno un jueves. Las usan Hoy y la ficha del alumno.
// Toda la lógica está en marcarAsistencia (js/logic/asistencia.js).
import { h, toast, mostrarHoja, cerrarHoja, tituloHoja } from './dom.js';
import * as storage from '../storage.js';
import { marcarAsistencia, asistenciaDe } from '../logic/asistencia.js';
import { cicloVigente, ultimoJueves, suspendidosDe } from '../logic/ciclos.js';
import { fechaLarga, fechaCorta, diaMesCorto } from '../logic/fechas.js';

const OPCIONES = [['confirmado', 'Confirmado'], ['no_asiste', 'No asiste']];
const NOMBRE = { confirmado: 'Confirmado', no_asiste: 'No asiste', justificado: 'Justificado' };

// Hoja "Justificar": nota obligatoria. Si ya estaba justificado, permite cambiar la nota o quitarlo.
// alVolver: Cancelar. alTerminar: tras guardar (por defecto, cierra la hoja).
export function abrirJustificar(alumno, fecha, { alVolver = cerrarHoja, alTerminar = cerrarHoja } = {}) {
  const previa = asistenciaDe(storage.obtener(), alumno.id, fecha);
  const ya = previa?.estado === 'justificado';
  const nota = h('textarea', { id: 'f-nota', rows: '3', maxlength: '200', autocapitalize: 'sentences', 'aria-describedby': 'f-nota-error' });
  nota.value = ya ? previa.nota : '';
  const error = h('p', { class: 'campo__error', id: 'f-nota-error', role: 'alert' });
  const guardar = (valor) => {
    try {
      storage.actualizar((e) => marcarAsistencia(e, { alumnoId: alumno.id, fecha, estado: valor, nota: nota.value }));
    } catch (err) {
      error.textContent = err.message;
      if (valor) nota.focus();
      return;
    }
    alTerminar();
    if (valor && !ya) {
      const est = storage.obtener();
      const ciclo = cicloVigente(est, alumno.id, fecha);
      toast(`Justificado. El ciclo de ${alumno.nombre} ahora termina el ${fechaCorta(ultimoJueves(ciclo, suspendidosDe(est)))}.`, 5000);
    } else toast(valor ? 'Nota actualizada.' : 'Justificación quitada: el ciclo vuelve a su largo anterior.', 4000);
  };
  const form = h('form', { novalidate: true },
    h('p', {}, `${alumno.nombre} no asiste el ${fechaLarga(fecha).toLowerCase()} con justificación: esta clase no se consume y su ciclo suma una clase al final.`),
    h('div', { class: 'campo' }, h('label', { for: 'f-nota' }, 'Nota (obligatoria)'), nota),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: alVolver }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, ya ? 'Guardar nota' : 'Justificar')
    ),
    ya ? h('button', { type: 'button', class: 'btn btn--peligro', onclick: () => guardar(null) }, 'Quitar justificación') : null
  );
  form.addEventListener('submit', (e) => { e.preventDefault(); guardar('justificado'); });
  mostrarHoja(tituloHoja('Justificar inasistencia'), form);
  nota.focus();
}

// Hoja "Daniela · jueves 03-dic" desde la ficha: Confirmado, No asiste, Justificado (pide la nota) y Quitar marca.
// volver(): reabre la ficha (refrescada).
export function abrirMarcar(alumno, fecha, { volver = cerrarHoja } = {}) {
  const previa = asistenciaDe(storage.obtener(), alumno.id, fecha);
  const actual = previa?.estado ?? null;
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const marcar = (valor) => {
    try {
      storage.actualizar((e) => marcarAsistencia(e, { alumnoId: alumno.id, fecha, estado: valor }));
    } catch (err) {
      error.textContent = err.message;
      return;
    }
    volver();
    toast(valor ? `${NOMBRE[valor]} el ${fechaCorta(fecha)}.` : `Marca quitada: ${fechaCorta(fecha)} queda sin confirmar.`);
  };
  const reabrir = () => abrirMarcar(alumno, fecha, { volver });
  mostrarHoja(
    tituloHoja(`${alumno.nombre} · jueves ${diaMesCorto(fecha)}`),
    actual === 'justificado' ? h('p', { class: 'nota-justificado' }, h('strong', {}, 'Nota: '), previa.nota) : null,
    h('p', { class: 'nota' }, `Ahora: ${actual ? NOMBRE[actual].toLowerCase() : 'sin confirmar'}.`),
    h('div', { class: 'acciones acciones--columna', role: 'group', 'aria-label': `Asistencia del ${fechaCorta(fecha)}` },
      OPCIONES.map(([valor, texto]) => h('button', {
        type: 'button', class: 'btn' + (actual === valor ? ' btn--primario' : ''), 'aria-pressed': String(actual === valor),
        onclick: () => (actual === valor ? volver() : marcar(valor))
      }, texto)),
      h('button', {
        type: 'button', class: 'btn' + (actual === 'justificado' ? ' btn--primario' : ''), 'aria-pressed': String(actual === 'justificado'),
        onclick: () => abrirJustificar(alumno, fecha, { alVolver: reabrir, alTerminar: volver })
      }, actual === 'justificado' ? 'Justificado (editar nota)' : 'Justificado'),
      h('button', { type: 'button', class: 'btn btn--peligro', disabled: !actual, onclick: () => marcar(null) }, 'Quitar marca'),
      error,
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Volver')
    )
  );
}
