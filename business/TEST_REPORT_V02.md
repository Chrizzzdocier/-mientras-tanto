# Resultados verificables · Business V0.2 · 2026-12-08

| Verificación | Resultado | Alcance / límite |
| --- | --- | --- |
| Pruebas Python | 26/26 pasaron | 10 heredadas + 16 nuevas: migración, suspensión/revocación, paquete inmutable, rol/origen, login, filtros, backups, pago reversado, eventos, outbox y concurrencia HTTP/SQLite. |
| Node referencia | 22/22 pasaron | Modelos históricos suministrados; no representan el servidor V0.2. |
| Node cola cliente | 5/5 pasaron | Red caída, respuesta parcial, múltiples sesiones, eventos vencidos conservados y almacenamiento local bloqueado. |
| Concurrencia HTTP | 100 peticiones por tamaño, 16 workers, 50/200/1000 establecimientos mixtos; 0 errores | Ver `LOAD_RESULTS_V02.json`: p95 43.9/50.0/73.1 ms, p99 1024.2/1038.6/80.9 ms. Simulación local sin jugadores reales, no SLA. |
| Restauración | Pasó | Snapshot SQLite + paquete inmutable, restauración en aislamiento y recuperación de sesión. |
| Navegador real | Intentado; no ejecutado | Playwright no pudo iniciar `/usr/bin/chromium`: falta `/usr/lib/chromium/chromium`. Sin capturas ni validación táctil. |
| Dispositivo físico | No ejecutado | Requiere entorno HTTPS aprobado y dispositivos. |
| Engine oficial | No integrado | Build V3.3 no disponible al revisar; puente V0.2 probado con un fixture ZIP mínimo. |

No se realizó despliegue, cobro real, envío de comunicaciones, contratación, fusión ni modificación del núcleo Engine. Los fallos y límites restantes figuran en `ISSUES.md`.

La auditoría indicaba `mergeable=false` para el PR #5. La consulta posterior al recurso de GitHub devolvió `mergeable=true`, `mergeable_state=clean`, borrador abierto y SHA de base/head sin cambios. No se intentó fusionar.
