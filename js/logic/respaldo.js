// Respaldo manual en JSON: crear, leer y calcular el aviso. Módulo puro.
import { SCHEMA_VERSION, migrar } from './store.js';
import { fechaLocal, diasEntre } from './fechas.js';

export const APP = 'sentea';
export const UMBRAL_AVISO_DIAS = 7;

// El respaldo lleva meta.ultimoRespaldo = exportado, igual que quedará el estado local
// si la exportación termina bien. Así, importar ese archivo deja los datos idénticos.
export function crearRespaldo(estado, ahora = new Date()) {
  const exportado = ahora.toISOString();
  return {
    app: APP,
    schemaVersion: estado.schemaVersion,
    exportado,
    datos: marcarRespaldo(structuredClone(estado), exportado)
  };
}

export function marcarRespaldo(estado, iso) {
  return { ...estado, meta: { ...estado.meta, ultimoRespaldo: iso } };
}

// Valida el texto de un archivo de respaldo. Devuelve { estado, resumen } o lanza un Error con mensaje claro.
export function leerRespaldo(texto) {
  let r;
  try {
    r = JSON.parse(texto);
  } catch {
    throw new Error('El archivo no es un JSON válido.');
  }
  if (!r || typeof r !== 'object' || r.app !== APP) {
    throw new Error('Este archivo no es un respaldo de Sentea.');
  }
  if (!Number.isInteger(r.schemaVersion) || !r.datos || typeof r.datos !== 'object' || Array.isArray(r.datos)) {
    throw new Error('El respaldo está incompleto o dañado.');
  }
  if (r.schemaVersion > SCHEMA_VERSION || r.datos.schemaVersion > SCHEMA_VERSION) {
    throw new Error(`Este respaldo es de una versión más nueva de Sentea (v${Math.max(r.schemaVersion, r.datos.schemaVersion)}). Actualiza la app antes de importarlo.`);
  }
  if (r.datos.schemaVersion !== r.schemaVersion) {
    throw new Error('El respaldo está dañado: las versiones no coinciden.');
  }
  const exportado = typeof r.exportado === 'string' && !Number.isNaN(Date.parse(r.exportado)) ? r.exportado : null;
  if (!exportado) throw new Error('El respaldo no tiene una fecha de exportación válida.');

  let estado;
  try {
    estado = migrar(r.datos);
  } catch (e) {
    throw new Error('El respaldo no se puede leer: ' + e.message);
  }
  return {
    estado,
    resumen: {
      alumnos: estado.alumnos.length,
      ciclos: estado.ciclos.length,
      pagos: estado.pagos.length,
      exportado
    }
  };
}

// Días de calendario desde el último respaldo, o null si nunca hubo.
export function diasDesdeRespaldo(meta, hoy = new Date()) {
  if (!meta?.ultimoRespaldo) return null;
  const ultimo = new Date(meta.ultimoRespaldo);
  if (Number.isNaN(ultimo.getTime())) return null;
  return Math.max(0, diasEntre(ultimo, hoy));
}

// Aviso si pasaron `umbral` días o más. Si nunca hubo respaldo, solo si ya hay alumnos.
export function necesitaAviso(meta, hoy = new Date(), umbral = UMBRAL_AVISO_DIAS, totalAlumnos = 0) {
  const dias = diasDesdeRespaldo(meta, hoy);
  if (dias === null) return totalAlumnos > 0;
  return dias >= umbral;
}

export function textoHaceDias(dias) {
  if (dias === null) return 'Nunca';
  if (dias === 0) return 'hoy';
  return dias === 1 ? 'hace 1 día' : `hace ${dias} días`;
}

export function nombreArchivo(fecha = new Date()) {
  return `sentea-respaldo-${fechaLocal(fecha)}.json`;
}
