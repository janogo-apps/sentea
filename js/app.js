// Arranque: pantalla de inicio, pestañas, datos, service worker.
import * as storage from './storage.js';
import { iniciarAlumnos } from './ui/alumnos.js';
import { toast } from './ui/dom.js';
import { iniciarTabs } from './ui/tabs.js';
import { iniciarRespaldo } from './ui/respaldo.js';
import { iniciarHoy } from './ui/hoy.js';
import { iniciarPagos } from './ui/pagos.js';
import { iniciarResumen } from './ui/resumen.js';
import { iniciarAvisos } from './ui/avisos.js';

const MARCA_ACTUALIZACION = 'sentea:recarga-por-actualizacion';

// ---------- Pantalla de inicio ----------
function iniciarSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const quitar = () => splash.remove();
  // Tras una recarga por actualización no se repite la animación.
  if (sessionStorage.getItem(MARCA_ACTUALIZACION)) return quitar();
  splash.addEventListener('animationend', (e) => { if (e.animationName === 'splash-salida') quitar(); });
  splash.addEventListener('pointerdown', quitar);
  setTimeout(quitar, 2500); // respaldo por si no se dispara animationend
}

// ---------- Service worker y actualización automática ----------
function iniciarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let tieneControlador = !!navigator.serviceWorker.controller;
  let recargando = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Primera instalación: el SW toma control, pero la página ya es la última versión.
    if (!tieneControlador) { tieneControlador = true; return; }
    if (recargando) return;
    // Evita bucles: como máximo una recarga por actualización cada 10 s.
    const ultima = Number(sessionStorage.getItem(MARCA_ACTUALIZACION) || 0);
    if (Date.now() - ultima < 10000) return;
    recargando = true;
    sessionStorage.setItem(MARCA_ACTUALIZACION, String(Date.now()));
    location.reload();
  });

  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // En iOS la app instalada puede quedar en memoria: buscar versión nueva al volver.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch((err) => console.warn('SW no registrado', err));
}

// ---------- Arranque ----------
iniciarSplash();
// La marca solo debe saltar la animación en la recarga inmediata.
setTimeout(() => sessionStorage.removeItem(MARCA_ACTUALIZACION), 10000);

const { error } = storage.cargar();
if (error) toast('No se pudieron leer los datos guardados; se respaldaron aparte. ' + error.message, 8000);
navigator.storage?.persist?.().catch(() => {});

iniciarTabs();
iniciarAlumnos();
iniciarHoy();
iniciarPagos();
iniciarResumen();
iniciarAvisos();
iniciarRespaldo();
iniciarServiceWorker();
