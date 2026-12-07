---
proyecto: Sentea
estado: F1 completa (almacenamiento versionado, Alumnos, splash y auto-actualización publicados; cache sentea-v2)
ultima_actualizacion: 2026-12-07
repo: janogo-apps/sentea
proximo_hito: F1.5 — Exportar/Importar JSON y aviso de último respaldo
pendientes:
  - En el iPhone con la app instalada, comprobar que se actualizó sola a la nueva versión
  - En el iPhone, comprobar que se ve la animación de inicio
  - En el iPhone, crear un alumno, cerrar la app, abrir en modo avión y comprobar que el alumno sigue ahí
---

## Historial
- 2026-12-07 — F0: estructura base, PWA (manifest, íconos, service worker), CLAUDE.md y ESTADO.md. GitHub Pages activo desde main (raíz).
- 2026-12-07 — F1: esquema de datos v1 en localStorage (`sentea:v1`) con migraciones, pestaña Alumnos (agregar, editar, desactivar/reactivar, validación de celular chileno), animación de inicio y actualización automática del service worker.
