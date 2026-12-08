# Verificación del complemento — 2026-12-08

| Comprobación | Resultado | Límite |
|---|---|---|
| `npm test` | 21/21 pruebas | Reglas, referencias, rutas alternativas, distractores, migración, cambio de caso, foco y recorrido C01 en DOM simulado. |
| Dossier Dot `sha256sum -c SHA256SUMS` | 11/11 archivos OK | Integridad de la copia adjunta; el bundle Git no se integró. |
| HTTP V3.0.1 local | 11/11 recursos HTTP 200, 62 550 bytes sin comprimir; 100/100 solicitudes C01 en 157 ms en host local | No mide carga ni render en móvil. |
| Playwright Chromium | No ejecutado | Binario ausente y descarga HTTP 403 en este entorno. El guion E2E se actualizó para 320, 375, 390 y 1280 px. |
| Android/iPhone físicos, escaneo QR, lector de pantalla, tiempos de uso | Pendiente | No se declaran aprobados por pruebas matemáticas o DOM simulado. |

La prueba DOM confirma interacción, no mide disposición visual, rendimiento gráfico, toque real ni comprensión humana. Las soluciones editoriales C01–C05 tienen comprobación de unicidad en el dossier, que tampoco valida su jugabilidad.
