# Resultados V3.1 · 2026-12-08

## Implementado

- A06 Biblioteca sin pasillos: tablero de 12 celdas, movimientos ortogonales y no solapados, estantes y caja, dos destinos, deshacer/reiniciar, inventario, objeto plegado, combinación y ayudas graduales. Tres variantes; experto requiere guía compuesta. El solucionador de estados comprueba las tres variantes.
- C07 El menú del lunes imposible: escenas y fuentes JSON, dos rutas equivalentes para dos afirmaciones, clasificación de fuentes, reconstrucción de cabecera, comprobación de alcance y operación. Sin autor ficticio.
- Catálogo con categorías, cuaderno persistente, recuperación de tablero, objeto y casillas seleccionadas; diorama SVG experimental, tablero visual con profundidad y objetivos táctiles.
- V3.0.1 y versiones publicadas conservadas.

## Ejecución comprobada

`cd engine/v3 && npm ci && npm test`: 28/28 pruebas Node y DOM simulado pasan. Incluyen validación, soluciones/invalidaciones, rutas alternativas, ciclos de mecanismos, foco, navegación, sesiones por caso, recarga de tablero e inventario y regresiones V3.0.1. El recorrido de estados garantiza alcanzabilidad geométrica, pero no sustituye partidas humanas.

`npm run test:e2e`: bloqueado en este entorno: Playwright 1.65.2 no encuentra Chromium headless en `/home/agent/.cache/ms-playwright/chromium_headless_shell-1255/`. El script contiene recorridos a 320, 375, 390 y 1280 px, navegación táctil y recuperación de A06. No se declara ejecutado ni aprobado. No hubo pruebas en dispositivo físico ni medición de carga/render real; se requiere ejecución con `npx playwright install chromium`, prueba iOS Safari/Android Chrome y observación de partidas humanas antes de producción.

## Problemas abiertos

1. El objetivo 8–15 minutos y la satisfacción de A06 no han sido corroborados con jugadores. El tablero tiene una solución mínima corta; hacen falta más capas de exploración y momentos de sorpresa, sin alargarlo con lectura.
2. El diorama SVG proviene de referencia experimental y los escenarios secundarios usan SVG simples; la identidad artística, sombras, animación y respuesta de objetos requieren trabajo visual adicional.
3. Con un solo dispositivo, el almacenamiento local no sincroniza ni sobrevive a limpieza de datos. No hay exportación manual de partida.
4. La UI es usable por controles de 48 px y CSS adaptable, pero falta prueba de desbordamiento y lector de pantalla reales, contraste y rendimiento bajo red móvil.
5. Hay un mecanismo piloto de V3.0.1 considerado trivial; permanece como contenido heredado mientras se redefine su acertijo.
6. La validación de ciclos cubre dependencias de mecanismos. Otros ciclos narrativos entre transiciones/recetas se deben modelar antes de escalar el catálogo.

## Propuesta V3.2

Primero, playtests observados de A06 y C07 (sin pistas iniciales), con registro de tiempo, bloqueos, disfrute y recuperación. Luego, una segunda habitación con mecanismo espacial nuevo, feedback visual animado y activos propios por capas. Finalmente, contrato de adaptadores versionado y laboratorio independiente de sopa de letras con semilla y trazos táctiles. La integración de clásicos/sociales queda supeditada a la calidad comprobada de escape rooms.
