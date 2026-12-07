---
proyecto: sentea
estado: activo
ultima_actualizacion: "2026-12-07"
repo: janogo-apps/sentea
proximo_hito: "F4 — Resumen, prueba y recuperación"
pendientes:
  - En el iPhone (F1), comprobar auto-actualización, animación de inicio y que un alumno persiste en modo avión
  - En el iPhone (F1.5), exportar a Archivos/iCloud Drive y comprobar que llega el .json
  - En el iPhone (F1.5), exportar por WhatsApp a sí mismo
  - En el iPhone (F1.5), borrar el alumno de prueba (o reinstalar) e importar el respaldo desde Archivos
  - En el iPhone (F1.5), comprobar que "Último respaldo" se actualiza
  - En el iPhone (F2), crear un ciclo, marcar asistencia, suspender un jueves y revisar que se vean las alertas
  - En el iPhone (F3), registrar el pago del propio ciclo, ver que "Pagar hoy" desaparece y anularlo
  - En el iPhone (F3), revisar que la clase de prueba muestre "Gratis"
---

## Historial
- 2026-12-07 — F0: estructura base, PWA (manifest, íconos, service worker), CLAUDE.md y ESTADO.md. GitHub Pages activo desde main (raíz).
- 2026-12-07 — F1: esquema de datos v1 en localStorage (`sentea:v1`) con migraciones, pestaña Alumnos (agregar, editar, desactivar/reactivar, validación de celular chileno), animación de inicio y actualización automática del service worker.
- 2026-12-07 — F1.5: respaldo manual (Exportar con hoja de compartir o descarga, Importar con resumen, confirmación y copia previa en `sentea:v1:antes-de-importar`) y aviso en Hoy/Alumnos desde 7 días sin respaldo.
- 2026-12-07 — F2: ciclos (4 clases, suelta, prueba) con corrimiento por jueves suspendidos, pestaña Hoy (asistencia, alertas, navegación entre jueves), suspensión con confirmación si hay asistencias, ciclos en el detalle del alumno y estado de pago provisional (pago real en F3).
- 2026-12-07 — Situación al pasar `estado` a `activo`: F2 completa (ciclos, pestaña Hoy con asistencia y alertas, suspensión de jueves; cache sentea-v4).
- 2026-12-07 — F3: pestaña Pagos (cobrado del mes por medio, por cobrar, grupos vencido/pendiente/pagado/gratis), registrar y anular pago desde Pagos, Hoy y el detalle del alumno; clase de prueba gratis con migración 10000→0 (una sola vez); cache sentea-v5.
