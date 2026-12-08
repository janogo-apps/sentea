// Estado de la app y su esquema versionado. Módulo puro: sin DOM ni storage.

export const SCHEMA_VERSION = 2;

export const CONFIG_POR_DEFECTO = Object.freeze({
  precioCiclo: 34000,
  precioSuelta: 10000,
  precioPrueba: 0, // clase de prueba gratis
  horaClase: '19:00' // desde esta hora, el jueves de la clase cuenta como consumido
});

const COLECCIONES = ['alumnos', 'ciclos', 'sesiones', 'asistencias', 'pagos'];

export function crearEstadoVacio() {
  return {
    schemaVersion: SCHEMA_VERSION,
    alumnos: [],
    ciclos: [],
    sesiones: [],
    asistencias: [],
    pagos: [],
    config: { ...CONFIG_POR_DEFECTO },
    meta: { ultimoRespaldo: null, pruebaGratisMigrada: true }
  };
}

// Id de una asistencia: hay una sola por alumno y jueves, así que se deriva de ambos.
export const idAsistencia = (alumnoId, fecha) => `as:${alumnoId}:${fecha}`;

// v1 -> v2 (F5, confirmación previa): asistio -> confirmado; falto y aviso -> no_asiste.
// Cada asistencia recibe su id (lo usa la recuperación de un justificado).
export const ESTADO_V1_A_V2 = Object.freeze({ asistio: 'confirmado', falto: 'no_asiste', aviso: 'no_asiste' });

// MIGRACIONES[n] recibe un estado vN y devuelve uno vN+1.
// Al subir SCHEMA_VERSION, agregar aquí el paso correspondiente (y su test).
const MIGRACIONES = {
  1: (e) => {
    if (Array.isArray(e.asistencias)) {
      e.asistencias = e.asistencias.map((a) => (a && typeof a === 'object'
        ? { ...a, id: a.id ?? idAsistencia(a.alumnoId, a.fecha), estado: ESTADO_V1_A_V2[a.estado] ?? a.estado }
        : a));
    }
    return e;
  }
};

export function migrar(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Los datos no tienen un formato válido.');
  }
  const v = data.schemaVersion;
  if (!Number.isInteger(v) || v < 1) {
    throw new Error(`Versión de datos desconocida: ${JSON.stringify(v)}.`);
  }
  if (v > SCHEMA_VERSION) {
    throw new Error(`Los datos son de una versión más nueva (v${v}) que esta app (v${SCHEMA_VERSION}). Actualiza la app.`);
  }
  let actual = structuredClone(data);
  for (let n = v; n < SCHEMA_VERSION; n++) {
    const paso = MIGRACIONES[n];
    if (!paso) throw new Error(`Falta la migración de v${n} a v${n + 1}.`);
    actual = paso(actual);
    actual.schemaVersion = n + 1;
  }
  return completar(pruebaGratis(actual));
}

// F3: la clase de prueba pasa a ser gratis (sin cambiar schemaVersion).
// El precio anterior por defecto (10000) pasa a 0 en config y en los ciclos de prueba sin pago.
// Se aplica una sola vez (meta.pruebaGratisMigrada), para no pisar un precio que se configure después.
export const PRECIO_PRUEBA_ANTERIOR = 10000;

function pruebaGratis(e) {
  if (e.meta?.pruebaGratisMigrada) return e;
  if (e.config?.precioPrueba === PRECIO_PRUEBA_ANTERIOR) e.config.precioPrueba = 0;
  if (Array.isArray(e.ciclos)) {
    const pagados = new Set((Array.isArray(e.pagos) ? e.pagos : []).map((p) => p.cicloId));
    e.ciclos = e.ciclos.map((c) =>
      c?.tipo === 'prueba' && c.precio === PRECIO_PRUEBA_ANTERIOR && !pagados.has(c.id) ? { ...c, precio: 0 } : c);
  }
  e.meta = { ...(e.meta ?? {}), pruebaGratisMigrada: true };
  return e;
}

// Asegura que existan todas las claves del esquema actual.
function completar(e) {
  // reservasPrueba quedó sin uso (la reserva crea un alumno y un ciclo "prueba").
  // Se quita si viene vacía; si trae datos, se conserva tal cual para no perder nada.
  if (Array.isArray(e.reservasPrueba) && e.reservasPrueba.length === 0) delete e.reservasPrueba;
  const base = crearEstadoVacio();
  for (const k of COLECCIONES) {
    if (e[k] === undefined) e[k] = base[k];
    else if (!Array.isArray(e[k])) throw new Error(`El campo "${k}" debe ser una lista.`);
  }
  e.config = { ...base.config, ...(e.config ?? {}) };
  e.meta = { ...base.meta, ...(e.meta ?? {}) };
  return e;
}

export function serializar(estado) {
  return JSON.stringify(estado);
}

export function deserializar(texto) {
  let data;
  try {
    data = JSON.parse(texto);
  } catch {
    throw new Error('Los datos guardados no son JSON válido.');
  }
  return migrar(data);
}
