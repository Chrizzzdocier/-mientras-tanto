# Tecnologías gráficas: decisión V3.0

Investigación de documentación primaria, 8 de diciembre de 2026. El rendimiento indicado es una expectativa técnica, no un benchmark medido en móviles del restaurante.

| Opción | Licencia/coste | Mantenimiento y capacidad | Encaje aquí |
|---|---|---|---|
| SVG + HTML | Estándares abiertos del navegador; sin dependencia | SVG escalable y elementos HTML accesibles. Muchos nodos/animaciones pueden costar más en escenas densas. | Seleccionado: pocas escenas, objetos táctiles, texto legible y carga reducida. |
| Canvas 2D + HTML | API web sin coste | Dibujado imperativo; requiere gestionar repintados y accesibilidad en HTML aparte. | Viable para minijuegos visuales futuros. |
| Phaser (framework abierto) | MIT; distinguir Phaser Editor y otros productos | Proyecto mantenido por Phaser Studio; escenas, entrada, física y juegos más activos. Mayor complejidad y paquete que la necesidad actual. | Evaluar si se incorporan varias mecánicas en tiempo real. |
| PixiJS | MIT | Render WebGL/WebGPU/Canvas según soporte; motor gráfico mantenido, pero hay que implementar reglas, navegación y estructura de juego. | Evaluar para escenarios con muchos sprites y animación. |

Fuentes: [MDN Canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API), [MDN rendimiento](https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Fundamentals), [Phaser licencia](https://phaser.io/download/license), [Phaser mantenimiento](https://docs.phaser.io/), [PixiJS licencia](https://github.com/pixijs/pixijs), [PixiJS render](https://pixijs.com/guides/components/renderers/). Canvas no expone por sí solo sus contenidos a las herramientas de accesibilidad, motivo para conservar controles HTML. Phaser y PixiJS son gratuitos para este uso, sin exigir herramientas editoriales de pago.
