# Mientras Tanto Engine V3.0 — desarrollo

Ruta aislada `engine/v3/`; `main`, `index.html` y todas las rutas `preview/` siguen intactas. QR de producción aún no debe apuntar aquí. El jugador abre la URL, elige dificultad y puede volver sin cuenta ni instalación.

## Ejecutar

Desde `engine/v3`: `npm run serve`; abrir `http://localhost:8000/engine/v3/`. Requiere Python 3 y navegador moderno con módulos ES. No hay dependencias de ejecución, servicios de pago ni CDN. Abrir el HTML con `file://` falla porque `fetch` requiere servidor local.

`npm test` ejecuta las pruebas unitarias e integración de reglas y sesiones. Para E2E: `npm install`, `npx playwright install chromium`, `npm run test:e2e`. El ejecutable Chromium se puede indicar con `CHROMIUM_PATH`; por defecto Playwright usa el que instala. El paquete ZIP omite `node_modules`, que se puede regenerar con `npm install`.

## Estructura

- `content/receta-secreta.json`: aventura versionada, habitaciones, personajes, pistas, diálogos, mecánicas, reglas por dificultad y conclusión.
- `src/schema.js`: validación de referencias e IDs del contenido al iniciar.
- `src/session.js`: sesión local aislada por aventura, validación y restauración de checkpoint.
- `src/rules.js`: dependencias de mecanismos y conclusión.
- `src/app.js` y `src/style.css`: render, navegación, escenas vectoriales, selección y feedback.
- `tests/`: reglas, restauración y recorrido de navegador.
- `docs/`: auditoría, esquema, comparativa técnica, resultados y pendientes.

El QR permanente debe dirigir a una ruta estable controlada por el restaurante cuando se apruebe una versión. Para cada aventura futura se puede duplicar el JSON y seleccionar su ID en el cargador; una pantalla de catálogo y selección dinámica son tareas V3.1. Las escenas son ilustraciones vectoriales reutilizables con paletas por habitación; las posiciones de objetos vienen del JSON.
