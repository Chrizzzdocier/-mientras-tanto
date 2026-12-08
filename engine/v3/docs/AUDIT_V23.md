# Auditoría del código V2.3

Fuente: `preview/v2.3/index.html` en commit `62deab6`; revisión estática el 8 de diciembre de 2026. La URL pública se usa como referencia de la versión, pero las observaciones de código se fundamentan en el repositorio.

| Severidad | Hallazgo verificable | Consecuencia / corrección V3 |
|---|---|---|
| Alta | Un HTML combina estilos, historia, SVG, acciones globales, render y estado en bloques comprimidos. | Difícil producir nuevos casos y comprobar regresiones; se separaron JSON y módulos. |
| Alta | `selected` y `message` se mantienen fuera de `localStorage`; tras recargar se conserva la página pero se pierde el diálogo o la pista abierta. | Se guardan selección y mecanismo parcial en checkpoint. |
| Alta | `solve()` usa índices de persona y diálogo (`3-1`) y cadenas de IDs dispersas; modificar el orden de sospechosos rompe dependencias. | Los modos declaran requisitos y `culprit` por ID estable. |
| Media | `back()` vuelve por defecto a `hub`; el botón continuar de home usa `back()`, que puede salir a la vista anterior en vez de reanudar el contexto último. | Se preserva historial de vistas; quedan casos de UX por probar con usuarios. |
| Media | No hay validación de esquema, integridad de referencias ni versionado del guardado: solo comprueba que `seen` y `talk` son listas. | Se valida contenido y checkpoint. |
| Media | El manejador global de `error` sustituye todo `#app` incluso ante fallos ajenos, ocultando el estado de juego. | Error de arranque localizado, log técnico y reintento. |
| Media | Elementos interactivos se dibujan como marcadores superpuestos; textos pequeños y escenas 4:3 reducen espacio en móviles angostos. | Controles ≥44 px, etiquetas y tipografía adaptadas; falta prueba con usuarios y dispositivos físicos. |
| Media | El manual dice ordenar figuras por número de lados, una solución fácilmente inferible; las pistas `detail` revelan conclusiones directamente. | El rompecabezas actual conserva el contenido para reproducir el caso; rediseñar enigmas y ocultar pistas prematuras en V3.1. |
| Baja | Los estilos incluyen definiciones duplicadas de animaciones y capas sucesivas de reglas. | Hoja de estilos coherente por componentes. |

Riesgo narrativo pendiente: el registro biométrico identifica a Vera directamente. La conclusión resulta demasiado evidente una vez hallado. V3.0 prioriza el motor y conserva el misterio, incluida esa debilidad narrativa; una revisión editorial y pruebas a ciegas deben preceder a publicación.
