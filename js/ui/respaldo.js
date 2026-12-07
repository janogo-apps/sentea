// Respaldo: exportar/importar JSON y aviso de último respaldo.
import { h, toast, mostrarHoja, cerrarHoja, tituloHoja } from './dom.js';
import { showTab } from './tabs.js';
import * as storage from '../storage.js';
import {
  crearRespaldo, leerRespaldo, marcarRespaldo, diasDesdeRespaldo, necesitaAviso, textoHaceDias, nombreArchivo
} from '../logic/respaldo.js';
import { fechaHoraCorta } from '../logic/fechas.js';

const $ = (id) => document.getElementById(id);

export function iniciarRespaldo() {
  $('btn-exportar').addEventListener('click', exportar);
  $('btn-importar').addEventListener('click', () => $('input-importar').click());
  $('input-importar').addEventListener('change', alElegirArchivo);
  for (const b of document.querySelectorAll('[data-ir-respaldo]')) b.addEventListener('click', irARespaldo);
  document.addEventListener('sentea:cambio', render);
  // Si la app queda abierta de un día para otro, el texto se actualiza al volver.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') render(); });
  render();
}

function render() {
  const estado = storage.obtener();
  const hoy = new Date();
  const dias = diasDesdeRespaldo(estado.meta, hoy);
  $('respaldo-ultimo').textContent = textoHaceDias(dias);
  const aviso = necesitaAviso(estado.meta, hoy, undefined, estado.alumnos.length);
  const texto = dias === null ? 'Haz un respaldo: aún no tienes ninguno' : `Haz un respaldo: último ${textoHaceDias(dias)}`;
  for (const b of document.querySelectorAll('[data-ir-respaldo]')) {
    b.hidden = !aviso;
    b.textContent = texto;
  }
}

function irARespaldo() {
  showTab('resumen');
  $('respaldo').scrollIntoView({ block: 'start' });
}

// ---------- Exportar ----------
async function exportar() {
  const ahora = new Date();
  const respaldo = crearRespaldo(storage.obtener(), ahora);
  const texto = JSON.stringify(respaldo, null, 2);
  const nombre = nombreArchivo(ahora);
  try {
    const archivo = new File([texto], nombre, { type: 'application/json' });
    if (navigator.canShare?.({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: 'Respaldo de Sentea' });
    } else {
      descargar(texto, nombre);
    }
  } catch (err) {
    if (err?.name === 'AbortError') toast('Exportación cancelada. No se registró el respaldo.');
    else toast('No se pudo exportar: ' + (err?.message || err), 5000);
    return;
  }
  try {
    storage.actualizar((e) => ({ estado: marcarRespaldo(e, respaldo.exportado) }));
    toast('Respaldo exportado.');
  } catch (err) {
    toast(err.message, 5000);
  }
}

function descargar(texto, nombre) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
  const a = h('a', { href: url, download: nombre, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ---------- Importar ----------
async function alElegirArchivo(e) {
  const input = e.target;
  const archivo = input.files?.[0];
  input.value = ''; // permite volver a elegir el mismo archivo
  if (!archivo) return;

  let leido;
  try {
    leido = leerRespaldo(await archivo.text());
  } catch (err) {
    mostrarHoja(
      tituloHoja('No se pudo importar'),
      h('p', {}, err.message),
      h('p', { class: 'seccion__nota' }, 'Tus datos actuales no se modificaron.'),
      h('div', { class: 'acciones' }, h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cerrar'))
    );
    return;
  }

  const { estado, resumen } = leido;
  const n = (k, uno, varios) => `${resumen[k]} ${resumen[k] === 1 ? uno : varios}`;
  mostrarHoja(
    tituloHoja('Importar respaldo'),
    h('dl', { class: 'ficha' },
      h('dt', {}, 'Archivo'), h('dd', {}, archivo.name),
      h('dt', {}, 'Exportado'), h('dd', {}, fechaHoraCorta(new Date(resumen.exportado))),
      h('dt', {}, 'Contiene'), h('dd', {}, [n('alumnos', 'alumno', 'alumnos'), n('ciclos', 'ciclo', 'ciclos'), n('pagos', 'pago', 'pagos')].join(', '))
    ),
    h('p', { class: 'aviso-fuerte' }, 'Esto reemplazará todos los datos actuales.'),
    h('div', { class: 'acciones' },
      h('button', { type: 'button', class: 'btn', onclick: cerrarHoja }, 'Cancelar'),
      h('button', {
        type: 'button', class: 'btn btn--peligro btn--primario', onclick: () => {
          try {
            storage.reemplazarConCopia(estado);
            cerrarHoja();
            toast('Respaldo importado.');
          } catch (err) {
            toast(err.message, 6000);
          }
        }
      }, 'Reemplazar datos')
    )
  );
}
