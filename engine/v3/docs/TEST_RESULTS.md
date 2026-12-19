# Verificación V3.0 — 2026-12-08

| Prueba | Resultado | Alcance |
|---|---|---|
| `npm test` | 9/9 pasan | Esquema, referencias, restauración, guardado bloqueado, dependencias, dificultades e integración de interfaz en DOM simulado. |
| HTTP local | 7/7 recursos HTTP 200; 32 937 bytes sin compresión | Arranque desde servidor estático. |
| Solicitudes repetidas | 100/100 JSON; 253 ms en host local | Estabilidad de respuesta local; no mide rendimiento móvil ni carga pública. |
| Playwright Chromium | Bloqueada | Chromium de sistema es un lanzador sin binario; la descarga obtuvo HTTP 403. Script disponible en `tests/browser.mjs`. |
| Android Chrome, Safari iOS, QR/cámara, interrupciones reales | Pendiente | Requieren navegadores y dispositivos reales. |

La prueba de integración recorre selección de diálogo, recarga, mecanismos, solución y victoria. Las comprobaciones visuales y táctiles siguen pendientes.
