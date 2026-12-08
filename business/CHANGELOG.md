# CHANGELOG Business

## 0.2 · 2026-12-08 (rama de desarrollo)

- Migración SQLite V1→V2 transaccional: sesiones, suspensión, revocación, reclamaciones de outbox, hash de contenido, errores de planificador, reversión de pago y telemetría de ruleta.
- Recuperación por sesión en el cliente y confirmación de IDs; continuidad comercial acotada y revocación explícita inmediata.
- Paquetes Engine inmutables por SHA-256, rutas protegidas con cookie y puente de contexto/eventos; integración del Engine oficial pendiente.
- Origen HTTPS configurable detrás de proxy local explícito, cookies Secure, JSON obligatorio, CSRF, roles y límites de solicitudes/login.
- Filtrado antes de paginar, panel móvil con páginas, preferencias y excepciones; catálogo completo y ruleta con reglas coherentes.
- Avisos con lease atómico/reintentos, errores visibles; snapshots diarios verificables y restauración ensayada.
- Estadísticas de sesiones únicas completadas, expiraciones sin confirmación, categorías, dificultad, duración y periodo; reversión del último pago auditada.
- Regresiones Python/Node y medición HTTP concurrente para 50/200/1000 establecimientos mixtos.

## 0.1.1 · 2026-12-08

Base local aceptada: panel, pagos manuales, QR, catálogo, sesiones, auditoría y 22 pruebas de referencia.

## 0.3 — 2026-12-08 (rama de desarrollo)

- Migración transaccional V2→V3: consentimiento de avisos desactivado por defecto, índice de cola y registro de barridos de integridad.
- Descargas de contenido con validación de acceso de lectura, sin `UPDATE` por recurso; ZIP verificado al importar, ante cambios y periódicamente. ETag privado con revalidación, sin cachear respuestas personales.
- Límites separados por IP, login, slug e identidad de sesión; máximo de 128 conexiones y tiempo de espera por socket en el servidor local.
- Cola de eventos por claves separadas con migración V2, recuperación entre pestañas e idempotencia de IDs y continuidad en memoria si el navegador bloquea localStorage.
- Avisos agrupados y paginados, edición de consentimiento, confirmación explícita de pago y adaptador de recibos locales sin envío.
- Pruebas de regresión y sonda mixta HTTP 50/200/1000; plan de piloto HTTPS y restauración fuera del host. Sin integración de Engine oficial ni despliegue.
