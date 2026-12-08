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
