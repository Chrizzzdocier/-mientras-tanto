# Mientras Tanto Engine V3.0 — rama de desarrollo

Ruta `engine/v3/`. Las rutas `preview/`, `index.html` y `main` permanecen intactas. El QR público aún no debe dirigirse a esta versión. No hay cuentas, instalaciones ni dependencias de ejecución externas.

## Ejecutar y probar

Desde `engine/v3`: `npm run serve`; abrir `http://localhost:8000/engine/v3/`. Abrir `file://` no sirve porque las aventuras se cargan con `fetch`. Para seleccionar un caso: `?case=receta-secreta` o `?case=C01`. También hay un catálogo en la pantalla inicial. Cada partida se guarda por separado.

`npm ci && npm test` ejecuta pruebas de reglas e integración con DOM simulado. Para E2E real: `npx playwright install chromium && npm run test:e2e`. Puede configurarse `CHROMIUM_PATH` con un ejecutable disponible. El ZIP incluye código, datos, pruebas, documentación y `package-lock.json`, pero omite `node_modules`.

## Estructura

- `content/catalog.json`: lista permitida de casos y rutas JSON.
- `content/receta-secreta.json` y `C01.json`: dos casos separados del motor, el segundo basado en el guion Dot C01.
- `src/schema.js`: integridad de referencias y contratos.
- `src/session.js`: checkpoints aislados por ID y migración del piloto de 3.0.0 a 3.0.1.
- `src/inference.js`: comparación interpretada y afirmación demostrada mediante conjuntos exactos, incluidas rutas equivalentes.
- `src/rules.js`: dependencias de mecanismos y objetivos finales.
- `src/comparison.js`: mesa de comparación reutilizable.
- `src/app.js` y `src/style.css`: pantallas, SVG, foco, navegación y controles.
- `docs/`: auditoría, matriz QA, catálogo de identificadores, arquitectura, pruebas y pendientes.

C01 es un prototipo jugable de la deducción del guion. Conserva IDs C01 y M02/M03/M08/M27 como referencia; el tratamiento editorial, la calidad visual y las pruebas humanas siguen pendientes. No se importó el bundle Git de Dot.
