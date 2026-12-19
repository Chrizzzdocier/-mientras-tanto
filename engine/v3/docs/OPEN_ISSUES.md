# Errores y riesgos pendientes

| ID | Prioridad | Hallazgo | Criterio de cierre |
|---|---|---|---|
| MT-301 | Alta | Falta ejecutar E2E en Chromium, Android Chrome y Safari iOS. | Recorrer tres modos, recargas e interrupciones con dispositivos reales. |
| MT-302 | Alta | El registro biométrico delata a Vera; ordenar figuras por lados es trivial. | Reescribir acertijos con pistas independientes y realizar pruebas a ciegas. |
| MT-303 | Media | Cambiar `contentVersion` reinicia checkpoint. | Migrador con tests de progreso conservado. |
| MT-304 | Media | Falta catálogo y carga dinámica de aventuras; el código carga un JSON fijo. | Dos casos distintos con sesiones aisladas por ID. |
| MT-305 | Media | La ilustración SVG se repite entre escenarios. | Escenas propias legibles, comprobadas en móviles. |
| MT-306 | Media | `app.js` concentra vistas y eventos. | Dividir vistas y mecánicas con pruebas. |
| MT-307 | Media | Historial del navegador y pila interna pueden divergir al pausar y volver. | E2E de back/forward/reload y URLs profundas. |
| MT-308 | Media | Guardado local puede borrarse y no viaja entre dispositivos. | Evaluar exportación opcional sin cuenta. |
| MT-309 | Media | Soluciones públicas en JSON se pueden leer con herramientas de desarrollo. | Aceptar límite del juego casual o especificar validación externa. |
| MT-310 | Baja | Falta auditoría con lector de pantalla y jugadores reales. | Pruebas observadas de navegación, ritmo y comprensión. |
