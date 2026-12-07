// Pestaña Resumen: indicadores del mes (la sección Respaldo vive debajo, en index.html).
import { h } from './dom.js';
import * as storage from '../storage.js';
import { resumenMes } from '../logic/resumen.js';
import { fechaLocal, mesDe, sumarMeses, nombreMes, mesCorto } from '../logic/fechas.js';
import { formatearMonto } from '../logic/montos.js';

let mes = null;
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export function iniciarResumen() {
  document.addEventListener('sentea:cambio', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  render();
}

function irMes(m) {
  mes = m;
  render();
}

function tarjeta(titulo, valor, ...detalles) {
  return h('div', { class: 'total' },
    h('div', { class: 'total__titulo' }, titulo),
    h('div', { class: 'total__monto' }, valor),
    detalles.filter(Boolean).map((d) => h('div', { class: 'total__det' }, d)));
}

function lista(titulo, filas, vacio) {
  return h('section', { class: 'ranking', 'aria-label': titulo },
    h('div', { class: 'ranking__titulo' }, titulo),
    filas.length
      ? h('ol', { class: 'ranking__lista' }, filas.map(([nombre, valor]) => h('li', {}, h('span', {}, nombre), h('span', { class: 'ranking__valor' }, valor))))
      : h('p', { class: 'nota' }, vacio));
}

function render() {
  const hoy = fechaLocal();
  const actual = mesDe(hoy);
  const m = mes ?? actual;
  const r = resumenMes(storage.obtener(), { mes: m, hoy });
  const anterior = sumarMeses(m, -1);
  const siguiente = sumarMeses(m, 1);
  const nombre = nombreMes(m).split(' ')[0];

  document.getElementById('resumen').replaceChildren(...[
    h('div', {},
      h('h1', { id: 'h-resumen' }, 'Resumen'),
      h('p', { class: 'sub sub--pegado' }, 'Asistencia y cobros del mes')),
    h('nav', { class: 'semana', 'aria-label': 'Cambiar de mes' },
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Mes anterior, ${nombreMes(anterior)}`, onclick: () => irMes(anterior) }, `‹ ${mesCorto(anterior)}`),
      h('span', { class: 'semana__titulo' }, capital(nombreMes(m))),
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Mes siguiente, ${nombreMes(siguiente)}`, onclick: () => irMes(siguiente) }, `${mesCorto(siguiente)} ›`)),
    m !== actual ? h('button', { type: 'button', class: 'semana__hoy', onclick: () => irMes(null) }, 'Volver a este mes') : null,
    h('div', { class: 'totales' },
      tarjeta('Clases realizadas', `${r.clasesRealizadas} de ${r.clasesDelMes}`,
        r.suspendidas ? plural(r.suspendidas, 'suspendida', 'suspendidas') : 'Sin suspensiones'),
      tarjeta('Asistencia promedio', r.asistenciaPromedio === null ? '—' : `${r.asistenciaPromedio} %`,
        r.asistenciaPromedio === null ? 'Sin asistencias marcadas'
          : `${plural(r.asistencias.confirmado, 'confirmado', 'confirmados')} · ${r.asistencias.no_asiste} no ${r.asistencias.no_asiste === 1 ? 'asiste' : 'asisten'}`,
        r.asistencias.justificado ? `${plural(r.asistencias.justificado, 'justificado', 'justificados')} (no cuentan)` : null),
      tarjeta(`Cobrado en ${nombre}`, formatearMonto(r.cobrado.total),
        `Transferencia ${formatearMonto(r.cobrado.transferencia)}`, `Efectivo ${formatearMonto(r.cobrado.efectivo)}`),
      tarjeta('Por cobrar (a hoy)', formatearMonto(r.porCobrar.total),
        plural(r.porCobrar.cantidad, 'ciclo', 'ciclos'), r.porCobrar.vencidos ? plural(r.porCobrar.vencidos, 'vencido', 'vencidos') : null)
    ),
    lista('Más constantes', r.masConstantes.map((x) => [x.alumno.nombre, `${x.confirmado} de ${x.clases}`]), 'Aún no hay asistencias este mes.'),
    lista('Más inasistencias', r.masInasistencias.map((x) => [x.alumno.nombre,
      [x.no_asiste ? `${x.no_asiste} no asiste` : null, x.justificado ? plural(x.justificado, 'justificado', 'justificados') : null].filter(Boolean).join(' · ')]),
    'Nadie faltó este mes.')
  ].filter(Boolean));
}
