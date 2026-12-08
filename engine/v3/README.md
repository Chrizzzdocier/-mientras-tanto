# Mientras Tanto Engine V3.2 · laboratorio de desarrollo

Rama independiente `dev/engine-v3.2` a partir de V3.1. `main`, `preview/` y el QR público no se modifican. La entrada preparada `experimental/v3.2/` solo funciona si se sirve esta rama; no está publicada.

## Ejecutar

Desde `engine/v3`: `npm ci && npm run serve`, abrir `http://localhost:8000/experimental/v3.2/` o `http://localhost:8000/engine/v3/?case=A06` (`ER05`, `C07`, `C01`, `receta-secreta`). El jugador no necesita cuenta, instalación ni dependencias de pago. Se necesita HTTP para cargar JSON; `file://` no funciona.

`npm test` ejecuta reglas y DOM simulado. `npx playwright install chromium && npm run test:e2e` intenta navegador real (requiere descarga habilitada); `CHROMIUM_PATH=/ruta/binario npm run test:e2e` usa navegador local. El script guarda capturas en `engine/v3/artifacts/` al ejecutarse exitosamente. Las capturas no vienen en el ZIP porque aquí no hubo binario ejecutable. El guardado usa localStorage por aventura y migra partidas A06/C07 de V3.1.

## Publicación experimental preparada

Servir la rama en una ruta separada y abrir `/experimental/v3.2/` en teléfonos de prueba. Verificar base URL, los JSON/SVG, los cuatro anchos, pausa/recarga, almacenamiento denegado y navegador atrás. La configuración de GitHub Pages o cualquier URL pública exige autorización expresa; no apuntar el QR permanente ni fusionar a `main`. El ZIP se reproduce desde el commit con `git archive --format=zip -o Mientras_Tanto_Engine_V3.2.zip HEAD`, seguido de `unzip -t` y `npm ci && npm test` desde `engine/v3`.

## Archivos

`content/` conserva casos declarativos. `src/modes/escape.js` resuelve rutas y colisiones; `src/modes/layers.js` manipula capas; `src/inventory.js` gestiona estados y combinaciones; `src/inference.js` valida interpretaciones. `src/views/layers.js` dibuja la mesa de luz. `src/app.js` gestiona navegación y vistas existentes, con cabecera/navegación estables en una misma página. `assets/` contiene escenas, retratos y fichas. `docs/V32_RESULTS.md` distingue resultados y pendientes; `docs/ASSET_MAP_V32.md` especifica correspondencias; la documentación V2.3–V3.1 permanece versionada.
