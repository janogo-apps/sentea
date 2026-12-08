#!/usr/bin/env node
// Test de humo de la interfaz, sin dependencias: levanta `python3 -m http.server`, abre Chrome headless
// por el protocolo de depuración (CDP, con el WebSocket nativo de Node), carga ?demo=1, recorre las
// 4 pestañas y varias hojas, recarga, y falla si hay errores en la consola o algún paso no se cumple.
// También comprueba que todos los archivos del shell de sw.js respondan 200.
//
// La página corre con una fecha fija (HUMO_HOY, por defecto el lunes 2026-12-07 a las 10:00) para que
// el escenario de prueba y el aviso de confirmación (lunes a jueves) sean siempre iguales.
//
// Uso: node scripts/humo.mjs   (o npm run humo). CHROME_PATH permite indicar otro Chrome/Chromium.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME_PATH ?? [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
].find(existsSync);
// Ruido externo que no depende de la app (fuentes de Google sin conexión, etc.).
const IGNORAR = /fonts\.(googleapis|gstatic)\.com/;
const HOY = process.env.HUMO_HOY ?? '2026-12-07';
// Reloj fijo dentro de la página: new Date() y Date.now() parten de HOY a las 10:00 y avanzan normal.
const RELOJ = `(() => {
  const Real = Date;
  const [y, m, d] = ${JSON.stringify(HOY)}.split('-').map(Number);
  const delta = new Real(y, m - 1, d, 10, 0, 0).getTime() - Real.now();
  class Fija extends Real {
    constructor(...a) { if (a.length) super(...a); else super(Real.now() + delta); }
    static now() { return Real.now() + delta; }
  }
  globalThis.Date = Fija;
})();`;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const procesos = [];
let carpetaChrome = null;

function puertoLibre() {
  return new Promise((res, rej) => {
    const s = net.createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); });
  });
}

async function esperar(fn, ms, que) {
  const fin = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* reintentar */ }
    if (Date.now() > fin) throw new Error(`Tiempo agotado esperando ${que}`);
    await dormir(100);
  }
}

async function limpiar() {
  await Promise.all(procesos.map((p) => new Promise((res) => {
    if (p.exitCode !== null || p.signalCode !== null) return res();
    p.once('exit', res);
    try { p.kill('SIGKILL'); } catch { res(); }
    setTimeout(res, 3000);
  })));
  if (carpetaChrome) {
    try { rmSync(carpetaChrome, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* temporal del sistema */ }
  }
}

// ---------- Cliente CDP mínimo ----------
async function conectar(url) {
  const ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('No se pudo conectar a Chrome')); });
  let n = 0;
  const pendientes = new Map();
  const oyentes = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pendientes.has(m.id)) {
      const { res, rej } = pendientes.get(m.id);
      pendientes.delete(m.id);
      m.error ? rej(new Error(m.error.message)) : res(m.result);
    } else for (const o of oyentes) o(m);
  };
  return {
    enviar: (method, params = {}) => new Promise((res, rej) => {
      const id = ++n;
      pendientes.set(id, { res, rej });
      ws.send(JSON.stringify({ id, method, params }));
    }),
    alEvento: (fn) => oyentes.push(fn),
    cerrar: () => ws.close()
  };
}

// ---------- Pasos que corren dentro de la página ----------
const PASOS_1 = async () => {
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const ok = []; const fallas = [];
  const ver = (cond, msg) => (cond ? ok : fallas).push(msg);
  const $ = (s) => document.querySelector(s);
  const hoja = $('#hoja');
  const boton = (texto, raiz = document) => [...raiz.querySelectorAll('button')].find((b) => b.textContent.trim() === texto);

  ver(!!$('#splash'), 'animación de inicio presente al cargar');
  $('#splash')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  ver(!$('#splash'), 'tocar la animación de inicio la salta');
  $('#btn-demo').click();
  await pausa(50);
  const datos = JSON.parse(localStorage.getItem('sentea:v1'));
  ver(datos.alumnos.length >= 7 && datos.schemaVersion === 2, 'datos de prueba cargados y guardados (esquema v2)');

  // Aviso de confirmación: visible en Hoy y Alumnos, antes del de respaldo, y lleva al jueves.
  const banner = $('#tab-hoy [data-ir-confirmar]');
  ver(!banner.hidden && /^Pendiente: confirmar \d+ alumnos? para el jueves \d\d-[a-z]{3}$/.test(banner.textContent), `aviso de confirmación visible («${banner.textContent}»)`);
  ver(!$('#tab-alumnos [data-ir-confirmar]').hidden, 'aviso de confirmación también en Alumnos');
  const orden = [...$('#tab-hoy').children].filter((x) => !x.hidden).map((x) => x.className);
  ver(orden.indexOf('banner-confirmar') === 0 && orden.indexOf('banner-respaldo') === 1, 'el aviso de confirmar va antes que el de respaldo');
  $('#hoy .semana__btn:last-of-type').click();
  $('[data-tab="alumnos"]').click();
  $('#tab-alumnos [data-ir-confirmar]').click();
  await pausa(30);
  ver(!$('#tab-hoy').hidden && !$('#hoy .semana__hoy'), 'tocar el aviso lleva a Hoy, al jueves pendiente');

  for (const tab of ['hoy', 'alumnos', 'pagos', 'resumen']) {
    $(`[data-tab="${tab}"]`).click();
    await pausa(30);
    const panel = $(`#tab-${tab}`);
    ver(!panel.hidden && panel.innerText.trim().length > 40, `pestaña ${tab}: visible y con contenido`);
  }
  // Hoy
  $('[data-tab="hoy"]').click();
  ver($('#hoy .asistencia') && $('#hoy .alerta'), 'Hoy: filas de asistencia y alertas');
  ver(/\d+ confirmados? · \d+ no asisten? · \d+ sin confirmar/.test($('#hoy-conteo').textContent), 'Hoy: encabezado con confirmados, no asisten y sin confirmar');
  ver(/^Clases del jueves \d\d-[a-z]{3}$/.test($('#hoy-lista-titulo')?.textContent), 'Hoy: «Clases del jueves DD-mmm» sobre las filas');
  // Justificado: la nota es obligatoria, alarga el ciclo y se puede quitar.
  const tarjetaDe = (n) => [...document.querySelectorAll('#hoy .asistencia')].find((t) => t.innerText.startsWith(n));
  const etiquetaDaniela = tarjetaDe('Daniela').querySelector('.etiqueta').textContent;
  boton('Justificado', tarjetaDe('Daniela')).click();
  ver(hoja.open && $('#hoja h2').textContent === 'Justificar inasistencia' && $('#hoja #f-nota'), 'Hoy: hoja de Justificado');
  $('#hoja form').requestSubmit();
  ver(hoja.open && /nota/.test($('#hoja #f-nota-error').textContent), 'Justificado: sin nota se rechaza');
  $('#hoja #f-nota').value = 'Prueba de humo';
  $('#hoja form').requestSubmit();
  ver(!hoja.open && /Justificado: Prueba de humo/.test(tarjetaDe('Daniela').innerText), 'Justificado: la nota se ve bajo el nombre');
  ver(/de 5$/.test(tarjetaDe('Daniela').querySelector('.etiqueta').textContent), 'Justificado: el ciclo pasa a 5 clases');
  boton('Justificado', tarjetaDe('Daniela')).click();
  boton('Quitar justificación', hoja).click();
  ver(tarjetaDe('Daniela').querySelector('.etiqueta').textContent === etiquetaDaniela, 'Justificado: al quitarlo el ciclo vuelve a 4 clases');
  boton('Confirmado', tarjetaDe('Daniela')).click();
  ver(tarjetaDe('Daniela').querySelector('[aria-pressed="true"]')?.textContent === 'Confirmado', 'Confirmado: queda marcado');
  $('#hoy .semana__btn:last-of-type').click();
  ver($('#hoy h1').textContent.startsWith('Jueves'), 'Hoy: navegar al jueves siguiente');
  $('#hoy .semana__hoy')?.click();
  boton('Reservar clase de prueba', $('#hoy')).click();
  ver(hoja.open && $('#hoja h2').textContent === 'Reservar clase de prueba', 'Hoy: hoja de reserva de prueba');
  hoja.close();
  // Alumnos: detalle, nuevo ciclo, recuperación
  const abrirAlumno = (n) => [...document.querySelectorAll('#lista-alumnos .tarjeta')].find((t) => t.innerText.startsWith(n)).click();
  $('[data-tab="alumnos"]').click();
  [...document.querySelectorAll('#lista-alumnos .tarjeta')].find((t) => t.innerText.startsWith('Martín')).click();
  ver(hoja.open && $('#hoja .bloque'), 'Alumnos: detalle con ciclo');
  ver(/Lleva \d de 5/.test(hoja.innerText) && /Recuperación otorgada/.test(hoja.innerText), 'Alumnos: recuperación visible (lleva N de 5)');
  // Chips de colores (F6.1): Martín tiene confirmado y no asiste; cada chip lleva color, marca y leyenda.
  const chip = (estado) => hoja.querySelector(`.fecha[data-estado="${estado}"]`);
  const fondo = (el) => el && getComputedStyle(el).backgroundColor;
  ver(chip('confirmado') && chip('no_asiste') && chip('sin_confirmar') && chip('suspendido'), 'Chips: confirmado, no asiste, sin confirmar y suspendido');
  ver(new Set([fondo(chip('confirmado')), fondo(chip('no_asiste')), fondo(chip('sin_confirmar'))]).size === 3, 'Chips: cada estado tiene su color');
  ver(/✓/.test(chip('confirmado').textContent) && /✗/.test(chip('no_asiste').textContent) && getComputedStyle(chip('suspendido').querySelector('s')).textDecorationLine.includes('line-through'), 'Chips: ✓, ✗ y tachado (no solo color)');
  ver(/✓ confirmado/.test($('#hoja .leyenda')?.textContent) && /✗ no asiste/.test($('#hoja .leyenda').textContent), 'Chips: leyenda bajo las fechas');
  hoja.close();
  abrirAlumno('Ignacio');
  ver(fondo(chip('justificado')) !== fondo(hoja.querySelector('.fecha[data-estado="sin_confirmar"]')) && /J/.test(chip('justificado').textContent), 'Chips: el justificado (J) tiene color propio');
  chip('justificado').click();
  ver(/^Ignacio Bravo · jueves \d\d-[a-z]{3}$/.test($('#hoja h2').textContent) && /Nota: Control médico/.test($('#hoja .nota-justificado')?.textContent), 'Chip justificado: la hoja muestra la nota arriba');
  hoja.close();
  // Marcar desde la ficha (F6.3): Camila, su jueves sin confirmar.
  abrirAlumno('Camila');
  const tam = chip('sin_confirmar').getBoundingClientRect();
  ver(tam.height >= 44 && tam.width >= 44, `Chips tocables de al menos 44 px (${Math.round(tam.width)}×${Math.round(tam.height)})`);
  const fechaChip = chip('sin_confirmar').dataset.fecha;
  const llevaAntes = hoja.querySelector('.bloque__fila').textContent;
  const nChips = () => hoja.querySelectorAll('.fecha').length;
  const chipsAntes = nChips();
  chip('sin_confirmar').click();
  ver(/^Camila Rojas · jueves \d\d-[a-z]{3}$/.test($('#hoja h2').textContent) && ['Confirmado', 'No asiste', 'Justificado', 'Quitar marca'].every((t) => boton(t, hoja)), 'Chip: hoja con alumno, fecha y 4 opciones');
  boton('Confirmado', hoja).click();
  const chipF = () => hoja.querySelector(`.fecha[data-fecha="${fechaChip}"]`);
  ver(/^Camila/.test($('#hoja h2').textContent) && chipF()?.dataset.estado === 'confirmado', 'Chip: Confirmado refresca la ficha (chip verde)');
  chipF().click();
  boton('Justificado', hoja).click();
  $('#hoja #f-nota').value = 'Humo desde la ficha';
  $('#hoja form').requestSubmit();
  ver(chipF()?.dataset.estado === 'justificado' && nChips() === chipsAntes + 1, 'Chip: Justificado alarga el ciclo (una fecha más)');
  chipF().click();
  boton('Quitar marca', hoja).click();
  ver(chipF()?.dataset.estado === 'sin_confirmar' && nChips() === chipsAntes && hoja.querySelector('.bloque__fila').textContent === llevaAntes, 'Chip: Quitar marca vuelve al ciclo y al «Lleva» original');
  chipF().click();
  boton('No asiste', hoja).click();
  hoja.close();
  $('[data-tab="hoy"]').click();
  ver($('#hoy-lista-titulo')?.textContent.includes(` ${fechaChip.slice(8, 10)}-`), 'Hoy muestra el mismo jueves marcado en la ficha');
  const filaHoy = [...document.querySelectorAll('#hoy .asistencia')].find((t) => t.innerText.startsWith('Camila'));
  ver(filaHoy?.querySelector('[aria-pressed="true"]')?.textContent === 'No asiste', 'Chip: Hoy refleja la marca hecha en la ficha');
  $('[data-tab="alumnos"]').click();
  abrirAlumno('Martín');
  boton('Nuevo ciclo', hoja).click();
  ver($('#hoja #f-inicio'), 'Alumnos: hoja Nuevo ciclo');
  hoja.close();
  // Editar y eliminar ciclos (F6).
  abrirAlumno('Martín');
  boton('Editar ciclo', hoja).click();
  ver(/No se puede editar/.test($('#hoja h2').textContent) && /Primero anula el pago/.test(hoja.innerText) && boton('Ver pago', hoja), 'Editar ciclo pagado: explica el motivo y ofrece ver el pago');
  hoja.close();
  abrirAlumno('Valentina');
  boton('Editar ciclo', hoja).click();
  ver(/^Editar ciclo/.test($('#hoja h2').textContent) && $('#hoja input[value="prueba"]').checked, 'Editar ciclo: hoja precargada');
  $('#hoja input[value="suelta"]').checked = true;
  $('#hoja form').requestSubmit();
  ver(/Clase suelta/.test(hoja.innerText) && boton('Registrar pago', hoja), 'Editar ciclo: prueba → suelta (ahora pide pago)');
  boton('Eliminar ciclo', hoja).click();
  ver(/¿Eliminar este ciclo\?/.test($('#hoja h2').textContent), 'Eliminar ciclo: pide confirmación');
  boton('Eliminar', hoja).click();
  ver(/Sin ciclo activo/.test(hoja.innerText) && !boton('Eliminar ciclo', hoja), 'Eliminar ciclo: el alumno queda sin ciclo');
  hoja.close();
  // Pagos
  $('[data-tab="pagos"]').click();
  const deuda = $('#pagos .grupo--vencido .tarjeta') ?? $('#pagos .grupo .tarjeta');
  deuda.click();
  ver(hoja.open && /Registrar pago|Pago registrado/.test($('#hoja h2').textContent), 'Pagos: hoja de pago');
  hoja.close();
  // Resumen
  $('[data-tab="resumen"]').click();
  ver($('#resumen .total') && $('#resumen .ranking'), 'Resumen: tarjetas y listas');
  $('#resumen .semana__btn').click();
  ver($('#resumen .semana__titulo').textContent.length > 0, 'Resumen: mes anterior');
  ver(!!$('#respaldo'), 'Resumen: sección Respaldo presente');
  await navigator.serviceWorker?.ready;
  return { ok, fallas };
};

const PASOS_2 = async () => {
  const ok = []; const fallas = [];
  const ver = (cond, msg) => (cond ? ok : fallas).push(msg);
  document.getElementById('splash')?.remove();
  ver(document.querySelectorAll('#lista-alumnos .tarjeta').length >= 7, 'tras recargar: los alumnos persisten');
  ver(document.querySelector('#hoy h1')?.textContent.startsWith('Jueves'), 'tras recargar: Hoy se dibuja');
  ver(!!navigator.serviceWorker?.controller, 'tras recargar: el service worker controla la página');
  return { ok, fallas };
};

// ---------- Principal ----------
async function main() {
  if (!CHROME) throw new Error('No encontré Chrome ni Chromium. Indica la ruta con CHROME_PATH.');
  const puerto = await puertoLibre();
  const base = `http://127.0.0.1:${puerto}`;
  procesos.push(spawn('python3', ['-m', 'http.server', String(puerto), '--bind', '127.0.0.1'], { cwd: RAIZ, stdio: 'ignore' }));
  await esperar(async () => (await fetch(base + '/')).ok, 10000, 'el servidor local');

  const resultados = { ok: [], fallas: [] };
  // Archivos del shell del service worker.
  const shell = [...readFileSync(join(RAIZ, 'sw.js'), 'utf8').matchAll(/'(\.\/[^']*)'/g)].map((m) => m[1]);
  const malos = [];
  for (const f of shell) { const r = await fetch(new URL(f, base + '/')); if (r.status !== 200) malos.push(`${f} (${r.status})`); }
  (malos.length ? resultados.fallas : resultados.ok).push(malos.length ? `shell del SW con errores: ${malos.join(', ')}` : `shell del SW: ${shell.length} archivos responden 200`);

  const puertoCdp = await puertoLibre();
  carpetaChrome = mkdtempSync(join(tmpdir(), 'sentea-humo-'));
  procesos.push(spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${puertoCdp}`, `--user-data-dir=${carpetaChrome}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=390,844', 'about:blank'
  ], { stdio: 'ignore' }));
  const pagina = await esperar(async () => {
    const lista = await (await fetch(`http://127.0.0.1:${puertoCdp}/json/list`)).json();
    return lista.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  }, 15000, 'Chrome headless');

  const cdp = await conectar(pagina.webSocketDebuggerUrl);
  const errores = [];
  let cargas = 0;
  cdp.alEvento((m) => {
    if (m.method === 'Page.loadEventFired') cargas++;
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errores.push(`excepción: ${d.exception?.description ?? d.text}`);
    }
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'assert')) {
      errores.push(`console.${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    }
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') {
      const e = m.params.entry;
      if (!IGNORAR.test(e.url ?? '') && !IGNORAR.test(e.text)) errores.push(`log: ${e.text}${e.url ? ` (${e.url})` : ''}`);
    }
  });
  await cdp.enviar('Page.enable');
  await cdp.enviar('Runtime.enable');
  await cdp.enviar('Log.enable');
  await cdp.enviar('Page.addScriptToEvaluateOnNewDocument', { source: RELOJ });

  const correr = async (fn) => {
    const r = await cdp.enviar('Runtime.evaluate', { expression: `(${fn})()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const sumar = (r) => { resultados.ok.push(...r.ok); resultados.fallas.push(...r.fallas); };

  await cdp.enviar('Page.navigate', { url: `${base}/?demo=1#hoy` });
  await esperar(() => cargas >= 1, 15000, 'la carga de la página');
  await esperar(async () => (await correr(() => document.querySelector('#hoy h1') !== null)), 10000, 'que la app arranque');
  try { sumar(await correr(PASOS_1)); } catch (e) { resultados.fallas.push(`los pasos lanzaron un error: ${e.message}`); }

  await cdp.enviar('Page.reload');
  await esperar(() => cargas >= 2, 15000, 'la recarga');
  await esperar(async () => (await correr(() => document.querySelector('#hoy h1') !== null)), 10000, 'que la app arranque otra vez');
  await dormir(300);
  try { sumar(await correr(PASOS_2)); } catch (e) { resultados.fallas.push(`los pasos tras recargar lanzaron un error: ${e.message}`); }
  await dormir(300);
  cdp.cerrar();

  for (const m of resultados.ok) console.log(`✔ ${m}`);
  for (const m of resultados.fallas) console.log(`✖ ${m}`);
  for (const e of errores) console.log(`✖ consola: ${e}`);
  const fallo = resultados.fallas.length + errores.length;
  console.log(fallo ? `\nHUMO FALLA: ${resultados.fallas.length} pasos y ${errores.length} errores de consola.` : `\nHUMO PASA: ${resultados.ok.length} comprobaciones, 0 errores de consola.`);
  return fallo ? 1 : 0;
}

const guardia = setTimeout(async () => { console.error('✖ Tiempo total agotado (90 s).'); await limpiar(); process.exit(1); }, 90000);
main()
  .then(async (code) => { clearTimeout(guardia); await limpiar(); process.exit(code); })
  .catch(async (e) => { clearTimeout(guardia); console.error(`✖ ${e.message}`); await limpiar(); process.exit(1); });
