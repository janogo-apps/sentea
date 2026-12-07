// Adaptador de localStorage. Guarda después de cada cambio.
import { crearEstadoVacio, serializar, deserializar } from './logic/store.js';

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
  return res;
}
