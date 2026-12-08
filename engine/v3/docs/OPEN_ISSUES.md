# Pendientes verificables

| ID | Prioridad | Hallazgo | Cierre |
|---|---|---|---|
| MT-301 | Alta | E2E real y compatibilidad Android/iOS no ejecutados. | Probar QR, 320 px, teclados y reanudación tras interrupciones reales. |
| MT-302 | Alta | El sello geométrico del piloto sigue siendo trivial; C01 no se probó a ciegas. | Revisar pista y ejecutar sesiones ciegas por dificultad, documentar ambigüedades. |
| MT-303 | Media | Solo existe migración 3.0.0→3.0.1 del piloto. | Diseñar migraciones de esquema y versiones de todos los casos. |
| MT-304 | Media | Catálogo carga dos JSON, pero no hay rotación semanal ni versiones históricas fijadas a sesiones activas. | Separar publicación/catálogo y mantener rutas de versión estables. |
| MT-305 | Media | Escenarios SVG reutilizan la misma composición y retratos genéricos. | Arte por lugar y tests de reconocimiento en móviles. |
| MT-306 | Media | Render de pantallas y manejo de eventos concentrados en `app.js`; mecanismos físicos solo `combination|sequence`. | Extraer vistas e implementar adaptadores para tiempo, transformación y reparto. |
| MT-307 | Media | Navegación de navegador no validada en Chromium/Safari, especialmente tras cambio de caso. | E2E de back/forward/reload/pausa entre dos casos. |
| MT-308 | Media | Guardado local se borra al limpiar el navegador y no se transfiere. | Evaluar exportación voluntaria sin cuenta. |
| MT-309 | Media | Respuestas declarativas visibles en JSON público. | Aceptar límite o diseñar validación externa solo si se requieren premios. |
| MT-310 | Media | Contraste, lector de pantalla, ritmo, distracciones y carga cognitiva no verificados con jugadores. | Pruebas observadas y correcciones. |
| MT-311 | Media | C01 conserva identificadores M02/M03/M08/M27 como metadatos; M27 completo y otros 29 tipos no están implementados. | Prototipos jugables de familias distintas y cobertura de mecánicas. |
