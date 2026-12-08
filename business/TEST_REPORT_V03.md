# Verificación Business V0.3 — 8 de diciembre de 2026

## Ejecutado

- `python -m unittest discover -s business/tests -q`: **32/32** (26 V0.2 y seis regresiones V0.3). Cobertura nueva: migración V2→V3, autorización de recursos sin escrituras de sesión, cambio de archivo y barrido de integridad, consentimiento y adaptador local, restauración en directorio ajeno, NAT compartido con 40 sesiones HTTP y 800 recursos desde una IP, alertas paginadas. La prueba de 40 teléfonos usa clientes HTTP simulados tras una IP, no 40 aparatos.
- `node --test business/reference/*.test.mjs business/tests/*.test.mjs`: **31/31**, de ellas 22 históricas. Cobertura nueva: eventos simultáneos en dos instancias de pestaña, recarga, migración de la cola V2 y aislamiento entre dispositivos y continuidad de la pestaña si el almacenamiento está bloqueado. La duplicación de envío concurrente del mismo ID está cubierta por la idempotencia del servidor; no se afirma entrega exactamente una vez de un transportador externo.
- `python -m business.tests.load_probe_v03`: HTTP real en loopback en una sola instancia con 24 trabajadores, mezclando sesiones, catálogo, 3 recursos por partida, contexto, telemetría, estadísticas, pagos, suspensión/reactivación, planificador y snapshots concurrentes. Se conservan los datos completos en `LOAD_RESULTS_V03.json`.

| Restaurantes | Jugadores simulados | HTTP | Errores/429 | Partidas/eventos | p50 / p95 / p99 | Solicitudes/s |
|---:|---:|---:|---:|---:|---:|---:|
| 50 | 40 | 320 | 0 / 0 | 40 / 40 | 16.8 / 367.0 / 883.8 ms | 261.7 |
| 200 | 80 | 640 | 0 / 0 | 80 / 80 | 12.9 / 343.8 / 847.7 ms | 309.6 |
| 1,000 | 120 | 960 | 0 / 0 | 120 / 120 | 13.6 / 345.2 / 1,156.3 ms | 313.2 |

La memoria RSS máxima del proceso de la sonda fue 39,104 / 62,768 / 73,640 KiB. Los segundos CPU acumulados fueron 2.19 / 5.59 / 11.19, respectivamente. No se midieron métricas del proxy/TLS, contención de otros procesos, disco bajo fallo ni red móvil. Los 12 trabajos del operador no están incluidos en el contador HTTP. Las muestras no son comparables directamente con V0.2, que enviaba sólo 100 GET de `admin/overview` por escenario, y no justifican un SLA ni 2,000 jugadores concurrentes.

- Restauración en otro directorio desde snapshot incluye DB, paquete, sesión y hash. No es recuperación tras una pérdida física real del servidor.
- Se intentó `python -m business.tests.browser_smoke`; Playwright arrancó `/usr/bin/chromium`, pero el wrapper reportó `/usr/lib/chromium/chromium: not found` y cerró con código 127. **No se obtuvieron capturas ni resultados de navegador.**
- Consultadas las ramas remotas de GitHub: no existe una rama oficial V3.3 ni posterior disponible. No se ejecutó Engine oficial ni se comprobó su CSP; la sonda usa un ZIP mínimo y no representa jugabilidad.

## Pendiente antes de piloto privado

HTTPS con dominio/certificado, proceso supervisado, proxy que sobreescriba cabeceras, pruebas de 320/375/390 en navegador real y dispositivos físicos Safari/Chrome, seguridad ofensiva, Engine oficial y hooks narrativos, ensayo de 200/1000/2000 sesiones independientes cuando el entorno lo permita, fallo de disco/host y respaldo externo cifrado. Adaptador real de recordatorios sujeto a canal y consentimiento autorizados. El plan de `DEPLOY_PILOT_V03.md` no ejecuta despliegue ni gasto.
