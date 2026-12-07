// Navegación entre pestañas. Sin lógica de negocio (F0).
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
  if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
  document.querySelector('main').scrollTop = 0;
}

document.querySelector('.tabbar').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-tab]');
  if (btn) showTab(btn.dataset.tab);
});

showTab(location.hash.slice(1));

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW no registrado', err));
  });
}
