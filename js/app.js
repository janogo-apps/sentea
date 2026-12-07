// Arranque: pantalla de inicio, pestañas, datos, service worker.
import * as storage from './storage.js';
import { iniciarAlumnos } from './ui/alumnos.js';
import { toast } from './ui/dom.js';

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

// ---------- Pestañas ----------
const TABS = ['hoy', 'alumnos', 'pagos', 'resumen'];

function showTab(name) {
  if (!TABS.includes(name)) name = 'hoy';
  for (const id of TABS) {
    const panel = document.getElementById('tab-' + id);
    const btn = document.querySelector(`[data-tab="${id}"]`);
    const on = id === name;
    panel.hidden = !on;
    if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  }
  if (location.hash !== '#' + name) history.replaceState(null, '', location.pathname + location.search + '#' + name);
  document.querySelector('main').scrollTop = 0;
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

document.querySelector('.tabbar').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tab]');
  if (btn) showTab(btn.dataset.tab);
});
showTab(location.hash.slice(1));
iniciarAlumnos();
iniciarServiceWorker();
