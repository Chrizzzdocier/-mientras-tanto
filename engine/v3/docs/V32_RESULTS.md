# Informe V3.2 · 8 de diciembre de 2026

## Alcance implementado

- C07 conserva sus IDs canónicos `viral_crop`, `archive_manifest`, `original_crop`, `layout_proof`, `dispatch_ledger`, escenas y lógica de afirmaciones. Se incorporaron la terraza, archivo y taller de Dot V1.2. El adaptador mapea `mesa→terraza`, `imprenta→taller`, `shared_crop→viral_crop`; archivo permanece. `archive_manifest` se inspecciona en archivo y `dispatch_ledger` en taller, conforme al arte. El comedor conserva escena propia con ticket independiente a las 14:25. Las 10 variantes SVG visibles alternan estados de cinco objetos según evidencias guardadas. Los cuatro retratos usan cuatro capas y expresiones contextuales de diálogo, sin asociarlas a culpabilidad.
- A06 utiliza únicamente `src/modes/escape.js` como motor oficial. Se añadió prohibición de arista B4→C4 para respetar la entrada por C3. Los estantes deben acabar en C2/C3 además de las metas A4/C4. Casual mantiene el tablero abierto; Normal y Experto requieren abrir el plano y combinar tarjeta con marcador para formar guía antes de mover rieles. Experto conserva caja y recorridos ortogonales. Se incorporaron ilustración de sala y fichas Dot. Deshacer, confirmación de reinicio, inventario consumible y guardado de selección permanecen.
- ER05 implementa una segunda familia de escape desde JSON: explorar camarín/ventana/prensa, reunir persiana y soporte, combinar, instalar visor, girar/reflejar/restablecer/registrar capas y probar la prensa. Casual usa dos capas, Normal tres, Experto añade comparación entre sello y guía anterior. Las formas y el cuaderno explican la solución sin depender solo de tintas. Las tres escenas SVG se diseñaron para este prototipo; la mesa de luz se renderiza por `src/views/layers.js` y la lógica vive en `src/modes/layers.js`.
- El render mantiene cabecera y navegación montadas durante acciones en una vista; al cambiar de vista se reconstruye el shell. Las sesiones V3.1 A06/C07 migran a 3.2.0 conservando tablero, inventario, evidencias, vista y foco. El almacenamiento sigue siendo local por caso.

## Evidencia y ejecución

`npm ci && npm test`: 37/37 pruebas Node y DOM simulado, incluidos los 28 heredados adaptados, IDs/estados artísticos, recorridos de ER05, soluciones/errores, migración V3.1, guardado, foco y reinicio confirmado. BFS espacial: A06 Casual 9, Normal 10, Experto 11 movimientos mínimos; los tres estados iniciales son resolubles. 37 referencias de assets verificadas y parseadas como XML. `git diff --check` sin errores. Una comprobación HTTP en el mismo proceso devolvió 200 para la entrada experimental, HTML del motor, ER05 JSON y SVG de C07/ER05; esto solo verifica entrega estática, no ejecución del navegador.

`CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`: **no ejecutó casos**. El lanzador existe, pero `/usr/lib/chromium/chromium` falta (exit 127). `npx playwright install chromium`: descarga 403 desde CDN en este entorno. El guion E2E actualizado se incluye para 320/375/390/1280 px y deja capturas solo si se ejecuta con navegador real. No se hicieron pruebas iOS/Android físicos, pruebas de red móvil, lector de pantalla ni mediciones reales de carga inicial.

`docs/visual/*.png` son renders reales de los SVG de C07, A06 y ER05 mediante FFmpeg; se inspeccionó la composición. La lámina externa `Mientras_Tanto_V3.2_escenarios.png` combina seis renders. No son capturas de juego, teléfono ni E2E. Los archivos SVG son fuentes de runtime. La carga inicial estática estimada por tamaño de archivos principales de C07 (catálogo, JSON, app, CSS y primera escena) es ~95 KB sin contar módulos y transferencia; no se midió tiempo en red.

## Riesgos y límites

1. La duración 8–15 minutos, diversión, legibilidad y claridad de A06/ER05 no tienen validación humana. La ruta óptima de A06 sigue siendo corta aunque ahora exige preparación y estacionar los estantes. Hacen falta observaciones sin explicar soluciones y una ronda editorial de mecanismos.
2. La mesa de luz permite ensayo reversible; las transformaciones son discretas y verificables, pero la profundidad y sorpresa de ER05 requieren playtest. Las escenas ER05 son ilustraciones propias iniciales con menos detalle que las de Dot para C07.
3. La vista principal de A06 y los juegos de misterio permanecen en `app.js`; la separación completa de vistas y eventos queda pendiente. La optimización del shell reduce remounts, pero reconstruye el contenido principal tras acciones.
4. Guardado local no sobrevive a limpieza de datos ni sincroniza entre teléfonos; exportación/importación validada no está implementada.
5. El arte de C07 y cuatro personajes viene de Dot V1.2 como material original de referencia; se mantiene en esta rama experimental. La composición y expresiones se verificaron por assets, no por captura de navegador. Hay solo una transición facial ejecutable; las 12 animaciones del contrato Dot no están implementadas como clips.
6. QA de accesibilidad, rendimiento, 320/375/390 en navegador, almacenamiento denegado en móvil y red interrumpida requieren ambiente con navegador y dispositivo. El piloto heredado conserva un mecanismo trivial ya registrado.

## Siguiente revisión

Ejecutar `npm run test:e2e` con Chromium real, capturar las cuatro anchuras y probar iOS Safari y Android Chrome. Observar al menos una mesa por dificultad y modalidad, con interrupción después de combinar un objeto o registrar una capa. Registrar tiempo activo, ayudas, fallos de selección y explicación de la solución. Rehacer A06 si termina pronto o por tanteo; profundizar transiciones de ER05 antes de ampliar el catálogo. No publicar como versión comercial hasta esas pruebas y aprobación expresa.
