// Utilidades mínimas de DOM. El texto siempre entra como textContent (nunca HTML).

export function h(tag, props = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  el.append(...hijos.flat().filter((c) => c != null && c !== false));
  return el;
}

let timerToast;
export function toast(mensaje, ms = 3000) {
  const el = document.getElementById('toast');
  el.textContent = mensaje;
  el.classList.add('visible');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => el.classList.remove('visible'), ms);
}

// ---------- Hoja inferior (<dialog id="hoja">) ----------
const hoja = () => document.getElementById('hoja');
let hojaIniciada = false;

export function mostrarHoja(...contenido) {
  const d = hoja();
  if (!hojaIniciada) {
    d.addEventListener('click', (e) => { if (e.target === d) cerrarHoja(); });
    hojaIniciada = true;
  }
  d.replaceChildren(...contenido.flat().filter((c) => c != null && c !== false));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

export function cerrarHoja() {
  if (hoja().open) hoja().close();
}

export function tituloHoja(texto) {
  return h('h2', { id: 'hoja-titulo' }, texto);
}
