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
- Toda clase se consume, asista o no. La recuperación excepcional es un contador `extras` por ciclo, con fecha de otorgamiento y motivo opcional.
- Un jueves suspendido no cuenta para nadie y corre los ciclos una semana. Si ya tenía asistencia marcada, se pide confirmación y se borra esa asistencia.
- Estado de pago: **pendiente** si hoy <= primer jueves efectivo del ciclo; **vencido** si hoy > primer jueves efectivo. Sin abonos parciales: un pago por ciclo (monto = precio del ciclo, medio transferencia o efectivo).

## Fases
- F0: base, PWA y Pages.
- F1: datos y Alumnos.
- F1.5: Exportar/Importar JSON y aviso de último respaldo.
- F2: Hoy y ciclos.
- F3: Pagos.
- F4: Resumen, clase de prueba y recuperación.

## Fuera de alcance v1
- Mensaje de cobro por WhatsApp.
- Notas por alumno.
- Lista de espera.
- Modo oscuro.

## Cierre de sesión
- Al cerrar cada sesión, actualiza en ESTADO.md ultima_actualizacion, proximo_hito y pendientes. No cambies estado: lo decide Jaime.
