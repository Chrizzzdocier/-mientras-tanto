# Incidencias abiertas · Business V0.2

| ID | Prioridad | Estado / siguiente paso |
| --- | --- | --- |
| B-01 | Alta | No hay transporte real de avisos. La cola es persistente y concurrente; aprobar canal, consentimiento, idempotencia y reintentos en ensayo antes de enviar. |
| B-02 | Alta | Engine oficial V3.3 no estaba disponible en el repositorio consultado. Importación y puente protegidos funcionan con fixture; conectar hooks y probar partidas reales. |
| B-03 | Alta | Chromium de este entorno es un lanzador sin binario. No hay prueba visual 320/375/390 ni dispositivos físicos. |
| B-04 | Alta | Falta revisión de seguridad independiente para exposición pública, incluida protección de abuso distribuido y servidor HTTP. HTTPS experimental preparado, no desplegado. |
| B-05 | Media | El contenido ya descargado no puede revocarse retroactivamente del navegador. Revocación protege solicitudes nuevas y APIs. |
| B-06 | Media | Eventos de partidas vencidas quedan guardados localmente para conciliación, pero no hay herramienta de exportación/recuperación asistida. Evitar contar ausencia de finalización como abandono confirmado. |
| B-07 | Media | Releases e historial tienen paginación API; el panel muestra las primeras 50 versiones y los últimos 50 movimientos. Añadir navegación visual de esas secciones. |
| B-08 | Media | El límite de peticiones es por proceso y el proxy debe sanitizar `X-Forwarded-For`; evaluar controles compartidos si se despliegan varios procesos. |
| B-09 | Media | La carga HTTP local observó p99 >1 s en algunas muestras; comparar en hardware objetivo y medir jornadas operativas antes de comprometer capacidad. |
| B-10 | Baja | La retención de telemetría se ejecuta por comando optativo; acordar plazo y automatizar con aprobación de política. |

## V0.3: límites abiertos

- **B-11, alta:** `ThreadingHTTPServer` limitado a 128 conexiones sigue siendo un proceso de laboratorio; falta elegir, desplegar y ensayar pila HTTPS con dominio, certificado, gestor de procesos, monitor y almacenamiento persistente autorizados. No hay SLA.
- **B-12, alta:** falta build oficial Engine V3.3 o posterior, prueba de CSP, narrativa exacta y recuperación real. V3.2 histórica no se promueve.
- **B-13, alta:** snapshots locales verificados y restauración en directorio limpio probada; falta copia externa cifrada, política de retención aprobada y ensayo de pérdida física del host.
- **B-14, alta:** eventos no confirmados tras vencimiento permanecen en almacenamiento del dispositivo para conciliación; no existe conciliación automática segura de eventos posteriores a la autorización. No contar como completados.
- **B-15, media:** los límites en memoria sirven para un proceso. Un despliegue con varias instancias exige estado compartido y revalidación de identidad/proxy. Los umbrales necesitan carga representativa.
- **B-16, media:** adaptador de avisos sólo simulado. Faltan canal autorizado, consentimiento verificable y prueba de entrega real, con posibilidad de duplicado cuando el proveedor acepta y el proceso cae antes de confirmar.
- **B-17, media:** no se ejecutó navegador real ni dispositivos físicos porque el lanzador Chromium del entorno carece del binario; hay que validar panel y Engine a 320/375/390 en Chrome y Safari.
- **B-18, media:** falta ensayo de 200/1000/2000 sesiones independientes con tráfico de navegación real y comparación bajo HTTPS; el benchmark local es de una instancia en loopback.
