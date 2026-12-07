// Pestaña Pagos y hojas "Registrar pago" / detalle de pago.
import { h, toast, mostrarHoja, cerrarHoja, tituloHoja } from './dom.js';
import { chipPago } from './chips.js';
import * as storage from '../storage.js';
import { registrarPago, anularPago, totales, listarCiclosPorEstado, pagoDeCiclo, MEDIOS, NOMBRE_MEDIO } from '../logic/pagos.js';
import { TIPOS, suspendidosDe, primerJuevesEfectivo, ultimoJueves } from '../logic/ciclos.js';
import { fechaLocal, fechaCorta, mesDe, sumarMeses, nombreMes, mesCorto } from '../logic/fechas.js';
import { formatearMonto } from '../logic/montos.js';

let mes = null; // mes mostrado; null = el actual
const capital = (s) => s[0].toUpperCase() + s.slice(1);
const rango = (a, b) => (a === b ? fechaCorta(a) : `${fechaCorta(a)} – ${fechaCorta(b)}`);

export function iniciarPagos() {
  document.addEventListener('sentea:cambio', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  render();
}

function irMes(m) {
  mes = m;
  render();
}

function render() {
  const estado = storage.obtener();
  const hoy = fechaLocal();
  const actual = mesDe(hoy);
  const m = mes ?? actual;
  const t = totales(estado, { mes: m, hoy });
  const grupos = Object.fromEntries(listarCiclosPorEstado(estado, hoy).map((g) => [g.estado, g.items]));
  const pagadosMes = grupos.pagado.filter((i) => mesDe(i.pago.fecha) === m);
  const gratisMes = grupos.gratis.filter((i) => mesDe(i.primerJueves) === m);
  const anterior = sumarMeses(m, -1);
  const siguiente = sumarMeses(m, 1);

  const nodos = [
    h('div', {},
      h('h1', { id: 'h-pagos' }, 'Pagos'),
      h('p', { class: 'sub sub--pegado' }, `Ciclo de 4 clases ${formatearMonto(estado.config.precioCiclo)} · se paga antes de empezar`)
    ),
    h('nav', { class: 'semana', 'aria-label': 'Cambiar de mes' },
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Mes anterior, ${nombreMes(anterior)}`, onclick: () => irMes(anterior) }, `‹ ${mesCorto(anterior)}`),
      h('span', { class: 'semana__titulo' }, capital(nombreMes(m))),
      h('button', { type: 'button', class: 'semana__btn', 'aria-label': `Mes siguiente, ${nombreMes(siguiente)}`, onclick: () => irMes(siguiente) }, `${mesCorto(siguiente)} ›`)
    ),
    m !== actual ? h('button', { type: 'button', class: 'semana__hoy', onclick: () => irMes(null) }, 'Volver a este mes') : null,
    h('div', { class: 'totales' },
      h('div', { class: 'total' },
        h('div', { class: 'total__titulo' }, `Cobrado en ${nombreMes(m).split(' ')[0]}`),
        h('div', { class: 'total__monto' }, formatearMonto(t.cobrado.total)),
        h('div', { class: 'total__det' }, `Transferencia ${formatearMonto(t.cobrado.transferencia)}`),
        h('div', { class: 'total__det' }, `Efectivo ${formatearMonto(t.cobrado.efectivo)}`)
      ),
      h('div', { class: 'total' },
        h('div', { class: 'total__titulo' }, 'Por cobrar'),
        h('div', { class: 'total__monto' }, formatearMonto(t.porCobrar.total)),
        h('div', { class: 'total__det' }, t.porCobrar.cantidad === 1 ? '1 ciclo' : `${t.porCobrar.cantidad} ciclos`),
        t.porCobrar.vencidos ? h('div', { class: 'total__det total__det--vencido' }, t.porCobrar.vencidos === 1 ? '1 vencido' : `${t.porCobrar.vencidos} vencidos`) : null
      )
    )
  ];

  const seccion = (titulo, items, clase) => items.length
    ? h('section', { class: 'grupo ' + (clase ?? '') }, h('h2', { class: 'grupo__titulo' }, `${titulo} (${items.length})`), items.map((i) => tarjetaCiclo(i, hoy)))
    : null;
  nodos.push(
    seccion('Vencido', grupos.vencido, 'grupo--vencido'),
    seccion('Pendiente', grupos.pendiente),
    seccion(`Pagado en ${nombreMes(m).split(' ')[0]}`, pagadosMes)
  );
  if (gratisMes.length) {
    nodos.push(h('details', { class: 'grupo grupo--plegable' },
      h('summary', { class: 'grupo__titulo' }, `Gratis (${gratisMes.length})`),
      gratisMes.map((i) => tarjetaCiclo(i, hoy))
    ));
  }
  if (!grupos.vencido.length && !grupos.pendiente.length && !pagadosMes.length && !gratisMes.length) {
    nodos.push(h('div', { class: 'empty' }, 'No hay pagos pendientes ni pagos registrados este mes.'));
  }
  document.getElementById('pagos').replaceChildren(...nodos.filter(Boolean));
}

function tarjetaCiclo(i, hoy) {
  const monto = formatearMonto(i.monto);
  const detalle = {
    vencido: `${monto} · sin pago desde el ${fechaCorta(i.primerJueves)}`,
    pendiente: i.primerJueves === hoy ? `${monto} · pagar hoy` : `${monto} · pagar hasta el ${fechaCorta(i.primerJueves)}`,
    pagado: i.pago ? `${monto} · ${NOMBRE_MEDIO[i.pago.medio]} · ${fechaCorta(i.pago.fecha)}` : monto,
    gratis: 'Clase de prueba sin costo'
  }[i.estado];
  const abrir = i.estado === 'pagado' ? () => abrirDetallePago(i.pago.id) : i.estado === 'gratis' ? null : () => abrirRegistrarPago(i.ciclo.id);
  return h(abrir ? 'button' : 'div', { type: abrir ? 'button' : null, class: 'tarjeta', onclick: abrir },
    h('span', { class: 'tarjeta__fila' }, h('span', { class: 'tarjeta__nombre' }, i.alumno.nombre), chipPago(i.estado)),
    h('span', { class: 'tarjeta__det' }, `${TIPOS[i.tipo].nombre} · ${rango(i.primerJueves, i.ultimoJueves)}`),
    h('span', { class: 'tarjeta__det' }, detalle)
  );
}

function fichaCiclo(estado, ciclo) {
  const susp = suspendidosDe(estado);
  const alumno = estado.alumnos.find((a) => a.id === ciclo.alumnoId);
  return [
    h('dt', {}, 'Alumno'), h('dd', {}, alumno?.nombre ?? '—'),
    h('dt', {}, 'Ciclo'), h('dd', {}, `${TIPOS[ciclo.tipo].nombre} · ${rango(primerJuevesEfectivo(ciclo, susp), ultimoJueves(ciclo, susp))}`)
  ];
}

// Hoja "Registrar pago". volver(): a dónde regresar al terminar o cancelar.
export function abrirRegistrarPago(cicloId, { volver = cerrarHoja } = {}) {
  const estado = storage.obtener();
  const ciclo = estado.ciclos.find((c) => c.id === cicloId);
  if (!ciclo) return volver();
  const pago = pagoDeCiclo(estado, cicloId);
  if (pago) return abrirDetallePago(pago.id, { volver });
  const hoy = fechaLocal();
  let medio = null;
  const botones = MEDIOS.map((m) => h('button', {
    type: 'button', class: 'opcion-medio', 'aria-pressed': 'false', 'data-medio': m,
    onclick: () => {
      medio = m;
      for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset.medio === m));
      error.textContent = '';
    }
  }, NOMBRE_MEDIO[m]));
  const error = h('p', { class: 'campo__error', role: 'alert' });
  const fecha = h('input', { type: 'date', id: 'f-fecha-pago', value: hoy, max: hoy, required: true });
  const form = h('form', { novalidate: true },
    h('dl', { class: 'ficha' }, fichaCiclo(estado, ciclo),
      h('dt', {}, 'Monto'), h('dd', { class: 'monto' }, formatearMonto(ciclo.precio))),
    h('div', { class: 'campo' },
      h('span', { class: 'campo__etiqueta', id: 'medio-etiqueta' }, 'Medio de pago'),
      h('div', { class: 'medios', role: 'group', 'aria-labelledby': 'medio-etiqueta' }, botones)
    ),
    h('div', { class: 'campo' }, h('label', { for: 'f-fecha-pago' }, 'Fecha del pago'), fecha),
    error,
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Cancelar'),
      h('button', { type: 'submit', class: 'btn btn--primario' }, 'Registrar pago')
    )
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!medio) { error.textContent = 'Elige el medio de pago: transferencia o efectivo.'; return; }
    try {
      const r = storage.actualizar((est) => registrarPago(est, { cicloId, medio, fecha: fecha.value || hoy }));
      toast(`Pago registrado: ${formatearMonto(r.pago.monto)} por ${NOMBRE_MEDIO[medio].toLowerCase()}.`);
      volver();
    } catch (err) {
      error.textContent = err.message;
    }
  });
  mostrarHoja(tituloHoja('Registrar pago'), form);
}

export function abrirDetallePago(pagoId, { volver = cerrarHoja } = {}) {
  const estado = storage.obtener();
  const pago = estado.pagos.find((p) => p.id === pagoId);
  if (!pago) return volver();
  const ciclo = estado.ciclos.find((c) => c.id === pago.cicloId);
  const [y, m, d] = pago.fecha.split('-');
  mostrarHoja(
    tituloHoja('Pago registrado'),
    h('dl', { class: 'ficha' },
      ciclo ? fichaCiclo(estado, ciclo) : null,
      h('dt', {}, 'Monto'), h('dd', { class: 'monto' }, formatearMonto(pago.monto)),
      h('dt', {}, 'Medio'), h('dd', {}, NOMBRE_MEDIO[pago.medio]),
      h('dt', {}, 'Fecha'), h('dd', {}, `${d}-${m}-${y}`)
    ),
    h('div', { class: 'acciones acciones--columna' },
      h('button', { type: 'button', class: 'btn btn--peligro', onclick: () => confirmarAnular(pago, volver) }, 'Anular pago'),
      h('button', { type: 'button', class: 'btn', onclick: volver }, 'Cerrar')
    )
  );
}

function confirmarAnular(pago, volver) {
  const alumno = storage.obtener().alumnos.find((a) => a.id === pago.alumnoId);
  mostrarHoja(
    tituloHoja('¿Anular el pago?'),
    h('p', {}, `Se borrará el pago de ${formatearMonto(pago.monto)} de ${alumno?.nombre ?? 'este alumno'}. El ciclo volverá a quedar pendiente o vencido según su fecha.`),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: () => abrirDetallePago(pago.id, { volver }) }, 'Cancelar'),
      h('button', {
        type: 'button', class: 'btn btn--peligro btn--primario', onclick: () => {
          try {
            storage.actualizar((e) => anularPago(e, pago.id));
            toast('Pago anulado.');
            volver();
          } catch (err) {
            toast(err.message, 5000);
          }
        }
      }, 'Anular pago')
    )
  );
}
