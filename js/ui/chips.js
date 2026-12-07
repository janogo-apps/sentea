// Insignias de estado de pago.
import { h } from './dom.js';

export const PAGO = {
  pagado: { texto: 'Pagado', clase: 'chip chip--pagado' },
  pendiente: { texto: 'Pendiente', clase: 'chip chip--pendiente' },
  vencido: { texto: 'Vencido', clase: 'chip chip--vencido' },
  gratis: { texto: 'Gratis', clase: 'chip chip--salvia' }
};

export function chipPago(estadoPagoCiclo) {
  const p = PAGO[estadoPagoCiclo];
  return h('span', { class: p.clase }, p.texto);
}
