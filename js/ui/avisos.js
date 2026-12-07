// Aviso de confirmación (banner en Hoy y Alumnos). Solo dentro de la app: sin notificaciones del sistema.
import * as storage from '../storage.js';
import { pendientesConfirmar, textoPendientes } from '../logic/avisos.js';
import { fechaLocal } from '../logic/fechas.js';
import { irAJueves } from './hoy.js';

let pendiente = null;

export function iniciarAvisos() {
  for (const b of document.querySelectorAll('[data-ir-confirmar]')) {
    b.addEventListener('click', () => { if (pendiente) irAJueves(pendiente.fecha); });
  }
  document.addEventListener('sentea:cambio', render);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  render();
}

function render() {
  pendiente = pendientesConfirmar(storage.obtener(), fechaLocal());
  for (const b of document.querySelectorAll('[data-ir-confirmar]')) {
    b.hidden = !pendiente;
    b.textContent = pendiente ? textoPendientes(pendiente) : '';
  }
}
