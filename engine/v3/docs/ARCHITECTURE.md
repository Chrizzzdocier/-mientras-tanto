# Arquitectura y esquema declarativo V3

`catalog.json → JSON validado → sesión aislada → acciones → reglas → vista → guardado`. El navegador carga únicamente archivos estáticos del mismo origen. Textos editoriales pasan por escape HTML; SVG y botones HTML accesibles representan escenarios y controles. No se recopilan identidades de jugadores.

## Contrato de contenido

Cada caso declara `schemaVersion`, `id`, `contentVersion`, `scenes`, `characters`, `evidence`, `mechanics`, `comparisons`, `claims`, `modes` y `conclusion`. `catalog.json` limita qué archivo puede elegirse. Las posiciones de objetos son porcentajes normalizados. El validador comprueba IDs, fuentes, dependencias, relaciones y rutas de demostración.

`evidence` identifica la **fuente observada**. `comparisons` define dos fuentes, relaciones candidatas, relación coherente y explicación. El jugador las selecciona y **interpreta** su relación. `claims` define afirmaciones y `acceptedSets` de evidencia; `proofRoutes` vincula un conjunto concreto con las interpretaciones que lo sostienen. El jugador elige fuentes para **demostrar** una afirmación. Una selección extra no coincide con ningún conjunto exacto. Una afirmación ya demostrada vuelve a validarse al cerrar, por lo que alterar el checkpoint no transforma un conjunto inválido en victoria por accidente.

`modes` define objetivos lógicos distintos. C01 casual une precinto y ventana crítica; normal también explica por qué el recibo de Ada no atribuye una apertura; experto separa una presencia anterior del evento de 11:07. El cuaderno se mantiene en todos los modos. La receta original conserva sus mecánicas y añade cruces de registros para evitar mostrar el nombre del responsable en una sola fuente.

El cierre puede definir `conclusion.culprit`, una acción final o `resolution.prompts` generales. Las afirmaciones no están ligadas a sospechosos ni a intersecciones de candidatos: pueden describir una ruta, secuencia, reparto o cambio de estado. Un test construye una resolución de distribución sin personajes. Los tipos interactivos actuales del mecanismo físico son `combination` y `sequence`; módulos de línea temporal, manipulación física y distribución interactiva son ampliaciones pendientes. Sus decisiones finales genéricas pueden declararse hoy, pero aún no equivalen a un minijuego completo.

Las respuestas y la solución están en JSON público. Esto es aceptable para prototipo narrativo sin premios, no constituye protección contra herramientas de desarrollo. Las ilustraciones SVG son provisionales.

## Checkpoints y navegación

Clave `mt:v3:<id>`; guarda vista, pila, selección de objeto y diálogo, foco, desplazamiento por página, fuentes descubiertas, relaciones interpretadas, conjuntos demostrados, mecanismos parciales, hipótesis y cierre. Se guarda tras cada acción; recargar conserva el foco identificado cuando el control existe. Navegación propia y `history.pushState` manejan cambios de vista y caso; `popstate` restaura la página o carga el otro caso. Se muestra aviso si el navegador bloquea `localStorage`. Datos de navegación del navegador no sincronizan con otro dispositivo ni sobreviven a limpieza de datos.

La migración explícita para el piloto 3.0.0→3.0.1 conserva descubrimientos y vista. Otras versiones incompatibles vuelven a inicio. La migración completa de casos futuros sigue pendiente.
