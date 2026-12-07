// Navegación entre pestañas.
export const TABS = ['hoy', 'alumnos', 'pagos', 'resumen'];

export function showTab(name) {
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

export function iniciarTabs() {
  document.querySelector('.tabbar').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tab]');
    if (btn) showTab(btn.dataset.tab);
  });
  showTab(location.hash.slice(1));
}
