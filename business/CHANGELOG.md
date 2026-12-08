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
