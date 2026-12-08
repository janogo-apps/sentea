---
proyecto: sentea
estado: activo
ultima_actualizacion: "2026-12-08"
repo: janogo-apps/sentea
proximo_hito: "Feedback de la profesora tras la entrega"
pendientes:
  - OK del logo por la profesora
  - Feedback de la profesora
  - En el iPhone (F6), editar un ciclo sin pago y eliminar otro (ver «Primero anula el pago» en uno pagado)
  - En el iPhone (F6.1), revisar «Clases del jueves» en Hoy, «Lleva N de 4» en el detalle y los colores de los jueves (tocar un J para ver la nota)
  - En el iPhone (F6.2), el jueves 10-dic antes y después de las 19:00, ver que «Lleva N de 4» sube al volver a la app
  - En el iPhone (F6.3), en la ficha de un alumno tocar un jueves y marcar Confirmado, Justificado (el ciclo se alarga) y Quitar marca
  - v2, mensaje de cobro por WhatsApp
  - v2, notas por alumno
  - v2, lista de espera
  - v2, modo oscuro
---

## Historial
- 2026-12-07 — F0: estructura base, PWA (manifest, íconos, service worker), CLAUDE.md y ESTADO.md. GitHub Pages activo desde main (raíz).
- 2026-12-07 — F1: esquema de datos v1 en localStorage (`sentea:v1`) con migraciones, pestaña Alumnos (agregar, editar, desactivar/reactivar, validación de celular chileno), animación de inicio y actualización automática del service worker.
- 2026-12-07 — F1.5: respaldo manual (Exportar con hoja de compartir o descarga, Importar con resumen, confirmación y copia previa en `sentea:v1:antes-de-importar`) y aviso en Hoy/Alumnos desde 7 días sin respaldo.
- 2026-12-07 — F2: ciclos (4 clases, suelta, prueba) con corrimiento por jueves suspendidos, pestaña Hoy (asistencia, alertas, navegación entre jueves), suspensión con confirmación si hay asistencias, ciclos en el detalle del alumno y estado de pago provisional (pago real en F3).
- 2026-12-07 — Situación al pasar `estado` a `activo`: F2 completa (ciclos, pestaña Hoy con asistencia y alertas, suspensión de jueves; cache sentea-v4).
- 2026-12-07 — F3: pestaña Pagos (cobrado del mes por medio, por cobrar, grupos vencido/pendiente/pagado/gratis), registrar y anular pago desde Pagos, Hoy y el detalle del alumno; clase de prueba gratis con migración 10000→0 (una sola vez); cache sentea-v5.
- 2026-12-07 — F4: MVP completo. Pestaña Resumen (clases realizadas, asistencia promedio, cobrado, por cobrar, más constantes e inasistencias), reserva de clase de prueba desde Hoy, recuperación excepcional con corrimiento del ciclo siguiente, test de humo de la interfaz (`npm run humo`); cache sentea-v6.
- 2026-12-07 — Verificaciones de F1–F3 validadas en el iPhone: instalación, offline, alumnos, respaldo exportar/importar, ciclos, suspensión y pagos.
- 2026-12-07 — F5: confirmación previa de asistencia (sin confirmar, confirmado, no asiste, justificado con nota que otorga una recuperación con cascada), aviso «Pendiente: confirmar» en Hoy y Alumnos, Resumen con los nuevos estados; esquema v2 con migración de datos y respaldos v1; cache sentea-v7.
- 2026-12-07 — Pruebas F4 y F5 validadas en iPhone. MVP entregado a la profesora (https://janogo-apps.github.io/sentea/)
- 2026-12-08 — F6: editar ciclos (tipo y jueves de inicio, solo sin pago ni asistencias) y eliminarlos (solo sin pago; borra sus asistencias y recuperaciones), con la cascada sobre los ciclos siguientes; cache sentea-v8.
- 2026-12-08 — F6.1: Hoy aclara el jueves del número de clase («Clases del jueves DD-mmm»); el detalle y la lista muestran «Lleva N de M» (clases consumidas hasta hoy); jueves del ciclo con color por estado, marca (✓ ✗ J) y leyenda; cache sentea-v9.
- 2026-12-08 — F6.2: «Lleva N de M» cuenta el jueves de la clase solo desde la hora de la clase (config.horaClase, 19:00); se recalcula al abrir o volver a la app; cache sentea-v10.
- 2026-12-08 — F6.3: marcar la asistencia desde la ficha del alumno tocando el jueves (Confirmado, No asiste, Justificado con nota, Quitar marca), con la misma hoja de justificado que Hoy; chips tocables de 44 px; cache sentea-v11.
