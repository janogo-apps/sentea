# Sentea — reglas del proyecto

PWA para que una profesora de yoga controle asistencia, pagos y agenda desde su iPhone.

## Stack
- HTML/CSS/JS sin framework ni build. Se sirve estático desde GitHub Pages bajo `/sentea/`: usar siempre rutas relativas.
- Los cálculos van en módulos ES puros en `js/logic/` (sin DOM ni storage) y se prueban con `node --test` (carpeta `tests/`).
- Al cambiar archivos del shell, subir `CACHE_VERSION` en `sw.js` y mantener la lista `SHELL`.

## Pruebas
- Lógica: `node --test` (o `npm test`).
- Test de humo de la interfaz: `node scripts/humo.mjs` (o `npm run humo`). Sin dependencias: levanta `python3 -m http.server` en un puerto libre, abre Chrome headless por CDP con el WebSocket nativo de Node, carga `?demo=1`, recorre las 4 pestañas y las hojas principales, recarga, y falla si algún paso no se cumple, si hay errores en la consola o si algún archivo de `SHELL` no responde 200. Requiere Chrome o Chromium (ruta con `CHROME_PATH` si no está en la ubicación estándar).
- Correr ambos antes de pedir el OK de un commit que toque la interfaz.

## Datos
- Solo locales en el dispositivo, con esquema versionado (campo `schemaVersion` y migraciones explícitas).
- Nada de credenciales ni datos reales de alumnos en el repo; solo ejemplos ficticios.

## Flujo de trabajo
- Todo va a `main`. Commit y push solo con el OK de Jaime. Nunca usar force push.
- Reporte: tabla resumen más commit, push y hash. Sin diffs.
- Si se necesita una decisión o aprobación, pedirla explícitamente.

## Estilo
- Verde salvia `#CEDED4`, verde bosque `#313E35`.
- Titulares en Cormorant Garamond, cuerpo en Inter (con fallback del sistema).
- Áreas táctiles de mínimo 44 px.

## Reglas de negocio
- Clase todos los jueves a las 19:00.
- Ciclo de 4 clases pagado antes de empezar: $34.000. Clase suelta: $10.000. Clase de prueba gratis (precio configurable, por defecto $0): se muestra como «Gratis», sin alertas de pago y sin contar en «por cobrar».
- Asistencia: se confirma antes de la clase. Por alumno y jueves hay 4 estados: «sin confirmar» (por defecto; no se guarda registro), «confirmado», «no_asiste» y «justificado».
  - Confirmado cuenta como asistencia. Si confirmó y no llegó, la profesora lo cambia a «no_asiste».
  - No asiste: la clase se consume igual (las clases no se recuperan).
  - Justificado: nota obligatoria y NO consume la clase. Equivale a otorgar una recuperación (`extras` + 1 en el ciclo, con `{ fecha, motivo: nota, asistenciaId }` en `recuperaciones`), con la cascada sobre el ciclo siguiente. Al pasarlo a otro estado o desmarcarlo se quita esa recuperación; si el jueves extra ya tiene un estado marcado, se rechaza el cambio. Solo en ciclos de 4 clases.
  - No se marca un jueves suspendido ni a un alumno sin ciclo vigente.
  - Se marca desde Hoy o desde la ficha del alumno: tocar un jueves del ciclo (no suspendido) abre una hoja con Confirmado, No asiste, Justificado (pide la nota) y Quitar marca. Ambas usan `marcarAsistencia` y la misma hoja de justificado (`js/ui/asistencia.js`).
- Número de clase: en Hoy, «Clase X de N» es el número de la clase del jueves mostrado (la lista lleva el título «Clases del jueves DD-mmm»). En el detalle y en la lista de alumnos, «Lleva N de M» son las clases ya consumidas: los jueves del ciclo ya pasados, y el de hoy solo desde la hora de la clase (`config.horaClase`, por defecto "19:00"; no se escribe fija en la lógica). No cuentan suspendidos ni justificados. Es lo único que mira la hora: el resto de la lógica trabaja con fechas. La interfaz lo recalcula al abrir la app o al volver a ella (visibilitychange), sin temporizadores.
- Editar y eliminar ciclos:
  - Un ciclo se puede eliminar solo si no tiene pago; si lo tiene, primero se anula el pago. Al eliminarlo se borran sus asistencias y sus recuperaciones.
  - Un ciclo se puede editar (tipo y jueves de inicio) solo si no tiene pago ni asistencias marcadas (confirmado, no_asiste o justificado). En otro caso, la app explica qué falta y ofrece eliminarlo. Al cambiar el tipo, clases y precio se toman de la configuración (prueba = 0). El nuevo inicio debe ser jueves y no solaparse con otro ciclo del alumno.
  - Los ciclos siguientes del mismo alumno se recalculan con la misma cascada (vuelven a su inicio pedido si ya no se pisan). Se rechaza el cambio si dejaría asistencias fuera de ciclo.
- Recuperación excepcional manual: contador `extras` por ciclo, con fecha de otorgamiento y motivo opcional (solo ciclos de 4 clases).
- Sin notificaciones del sistema: el aviso es solo dentro de la app (banner «Pendiente: confirmar N alumnos para el jueves DD-mmm» en Hoy y Alumnos, desde el lunes de la semana de la próxima clase; va antes del aviso de respaldo).
- Un jueves suspendido no cuenta para nadie y corre los ciclos una semana. Si ya tenía asistencia marcada, se pide confirmación y se borra esa asistencia.
- Estado de pago: **pendiente** si hoy <= primer jueves efectivo del ciclo; **vencido** si hoy > primer jueves efectivo. Sin abonos parciales: un pago por ciclo (monto = precio del ciclo, medio transferencia o efectivo).

## Fases
- F0: base, PWA y Pages.
- F1: datos y Alumnos.
- F1.5: Exportar/Importar JSON y aviso de último respaldo.
- F2: Hoy y ciclos.
- F3: Pagos.
- F4: Resumen, clase de prueba y recuperación.
- F5: confirmación previa, justificado y aviso (esquema v2).
- F6: editar y eliminar ciclos.
- F6.1: número de clase y colores de asistencia.
- F6.2: clase consumida desde la hora de la clase.
- F6.3: marcar asistencia desde la ficha.

## Fuera de alcance v1
- Mensaje de cobro por WhatsApp.
- Notas por alumno.
- Lista de espera.
- Modo oscuro.

## Cierre de sesión
- Al cerrar cada sesión, actualiza en ESTADO.md ultima_actualizacion, proximo_hito y pendientes. No cambies estado: lo decide Jaime.
