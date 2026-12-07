---
proyecto: Sentea
estado: F1.5 completa (respaldo Exportar/Importar JSON y aviso de último respaldo publicados; cache sentea-v3)
ultima_actualizacion: 2026-12-07
repo: janogo-apps/sentea
proximo_hito: F2 — Hoy y ciclos
pendientes:
  - En el iPhone (F1), comprobar auto-actualización, animación de inicio y que un alumno persiste en modo avión
  - En el iPhone (F1.5), exportar a Archivos/iCloud Drive y comprobar que llega el .json
  - En el iPhone (F1.5), exportar por WhatsApp a sí mismo
  - En el iPhone (F1.5), borrar el alumno de prueba (o reinstalar) e importar el respaldo desde Archivos
  - En el iPhone (F1.5), comprobar que "Último respaldo" se actualiza
---

## Historial
- 2026-12-07 — F0: estructura base, PWA (manifest, íconos, service worker), CLAUDE.md y ESTADO.md. GitHub Pages activo desde main (raíz).
- 2026-12-07 — F1: esquema de datos v1 en localStorage (`sentea:v1`) con migraciones, pestaña Alumnos (agregar, editar, desactivar/reactivar, validación de celular chileno), animación de inicio y actualización automática del service worker.
- 2026-12-07 — F1.5: respaldo manual (Exportar con hoja de compartir o descarga, Importar con resumen, confirmación y copia previa en `sentea:v1:antes-de-importar`) y aviso en Hoy/Alumnos desde 7 días sin respaldo.
