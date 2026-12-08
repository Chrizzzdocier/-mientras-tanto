# Mientras Tanto Engine V3.1 · desarrollo experimental

Rama `dev/engine-v3.1`. `main`, `index.html` y `preview/` se conservan. No se cambió el QR de producción.

## Ejecutar

Desde `engine/v3`: `npm ci && npm run serve`. Abrir `http://localhost:8000/engine/v3/`. Las aventuras también se abren por `?case=A06`, `?case=C07`, `?case=C01` y `?case=receta-secreta`. Se requiere servidor HTTP; `file://` no puede cargar JSON mediante `fetch`. Ejecución sin cuentas ni instalación del jugador; npm es solo para pruebas de desarrollo.

`npm test`: pruebas de Node y DOM simulado. `npx playwright install chromium && npm run test:e2e`: pruebas de navegador con 320/375/390/1280 px. Se necesita acceso a la descarga de Chromium. Para un ejecutable local usar `CHROMIUM_PATH=/ruta/chromium npm run test:e2e`.

Para publicación experimental, servir la carpeta completa bajo una ruta nueva, verificar el enlace en teléfonos reales y compartirlo solo con probadores. El despliegue o modificación del QR de producción requiere autorización posterior. El ZIP reproducible se genera desde el commit con `git archive --format=zip -o Mientras_Tanto_Engine_V3.1.zip HEAD` y no incluye `node_modules`.

## Organización

`content/`: aventuras declarativas versionadas y catálogo. `src/modes/escape.js`: reglas espaciales. `src/inventory.js`: estados y recetas. `src/inference.js` y `comparison.js`: misterio. `src/session.js`: autoguardado local por caso. `src/schema.js`: referencias y alcanzabilidad. `src/app.js`, `style.css` y `assets/`: interfaz. `tests/`: reglas, DOM y navegador. `docs/ARCHITECTURE_V31.md` y `docs/V31_RESULTS.md`: contrato, evidencia, limitaciones y propuesta posterior. Los documentos de V3.0.1 permanecen versionados.
