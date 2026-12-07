// Adaptador de localStorage. Guarda después de cada cambio.
import { crearEstadoVacio, serializar, deserializar, SCHEMA_VERSION } from './logic/store.js';

export const CLAVE = 'sentea:v1';
let estado = null;

// Devuelve { estado, error }. Si los datos guardados no se pueden leer,
// se respaldan en otra clave (no se pierden) y se parte con un estado vacío.
export function cargar() {
  const texto = localStorage.getItem(CLAVE);
  if (texto == null) {
    estado = crearEstadoVacio();
    return { estado, error: null };
  }
  try {
    estado = deserializar(texto);
    // Si los datos eran de un esquema anterior, se guardan ya migrados (con copia del original).
    const previa = JSON.parse(texto).schemaVersion;
    if (previa < SCHEMA_VERSION) {
      localStorage.setItem(`${CLAVE}:antes-de-migrar-v${previa}`, texto);
      guardar();
    }
    return { estado, error: null };
  } catch (error) {
    localStorage.setItem(`${CLAVE}:ilegible:${Date.now()}`, texto);
    estado = crearEstadoVacio();
    return { estado, error };
  }
}

export function obtener() {
  return estado;
}

function guardar() {
  localStorage.setItem(CLAVE, serializar(estado));
}

// Aplica fn(estado) -> { estado, ... } y guarda. Si fn lanza, nada cambia.
// Si falla el guardado (p. ej., sin espacio), se revierte y se relanza.
export function actualizar(fn) {
  const anterior = estado;
  const res = fn(estado);
  estado = res.estado;
  try {
    guardar();
  } catch (e) {
    estado = anterior;
    throw new Error('No se pudo guardar en este dispositivo: ' + e.message);
  }
  avisarCambio();
  return res;
}

function avisarCambio() {
  document.dispatchEvent(new CustomEvent('sentea:cambio'));
}

export const CLAVE_ANTES_DE_IMPORTAR = `${CLAVE}:antes-de-importar`;

// Reemplaza todo el estado (importación). Antes guarda una copia de los datos actuales.
// Si algo falla, no se toca nada.
export function reemplazarConCopia(nuevo) {
  const anterior = estado;
  try {
    localStorage.setItem(CLAVE_ANTES_DE_IMPORTAR, serializar(anterior));
  } catch (e) {
    throw new Error('No se pudo guardar la copia de seguridad previa; no se importó nada. ' + e.message);
  }
  estado = nuevo;
  try {
    guardar();
  } catch (e) {
    estado = anterior;
    throw new Error('No se pudo guardar en este dispositivo; no se importó nada. ' + e.message);
  }
  avisarCambio();
}
