# Arquitectura y contrato declarativo

## Flujo

`JSON de aventura → validación → sesión/restauración → reglas → interfaz → guardado local`. El motor se sirve como archivos estáticos; no identifica al visitante ni realiza peticiones a terceros. Los textos del JSON se escapan antes de convertirse en HTML. Las escenas y personajes se dibujan con SVG; los controles son botones HTML para teclado y pantalla táctil.

## Esquema 1

`schemaVersion: 1`, `id` y `contentVersion` son obligatorios. `scenes[]` contiene `id`, `title`, `theme`, `objects[]` con `evidenceId,x,y` (porcentajes 0–100). `characters[]` contiene `id,name,role,appearance,dialogue[]` con ID global único y texto. `evidence[]` contiene ID, título, resumen, detalle y `sceneId` opcional. `mechanics[]` contiene ID, tipo `combination|sequence`, objeto activador `evidenceId`, `requires[]`, solución, evidencia `reveals` y pista. `modes` vincula dificultad a listas de evidencias y diálogos obligatorios. `conclusion` exige `culprit` y texto. IDs referenciados se validan antes de iniciar.

Las soluciones son cadenas exactas dentro del JSON público. Este diseño valida coherencia narrativa, pero un jugador con herramientas de desarrollo puede leer la respuesta; no es un sistema antitrampas. Los objetos `manual` y `recipe` se entregan solo al resolver sus mecanismos, la verificación se realiza en `rules.js`. La contradicción principal requiere registro biométrico, receta y declaración de Vera; en normal y experto se exigen además grabación y entrega externa para descartar a otros. Las dificultades modifican dependencias lógicas, no velocidad ni memorización.

## Checkpoint

Clave `mt:v3:<id>` en `localStorage`: `saveVersion`, `adventureId`, `contentVersion`, página, historial, evidencia y diálogo seleccionados, pistas encontradas, conversaciones, progreso parcial de mecanismos, sospechoso, pruebas elegidas y estado de victoria. Cada acción guarda antes de renderizar. Una versión incompatible o dañada inicia una partida nueva; queda pendiente migración entre versiones. Si el navegador prohíbe almacenamiento, se continúa en memoria y se informa en pantalla. El guardado es exclusivo de ese navegador y puede desaparecer al borrar datos del sitio o usar modo privado.

El botón Atrás usa el historial propio de la sesión; el botón de navegador dispara la misma operación `popstate`. Recargar conserva página, panel seleccionado y mecanismo parcial. No se sincronizan sesiones entre dispositivos.

## Extensión

Añadir nuevos tipos de mecánica implica incorporar un renderer en `puzzle()` y una función de validación de respuesta; el validador debe reconocer el tipo. La estructura desacopla datos y reglas, aunque `app.js` aún concentra el render y la delegación de eventos; separarlo por vistas es V3.1. La arquitectura permite cargar múltiples JSON; catálogo y carga dinámica todavía no están implementados.
