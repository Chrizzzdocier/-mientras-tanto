# Piloto privado HTTPS: preparación V0.3

**Estado:** plan y laboratorio local. No se ha comprado dominio, creado infraestructura, desplegado, enviado mensajes ni impreso QR público. No se debe anunciar como servicio comercial.

## Topología prevista

Un único origen HTTPS estable termina TLS en un proxy inverso administrado por el operador, que se comunica exclusivamente por loopback con el proceso Business. El proxy debe **sobrescribir**, no anexar, `Host`, `X-Forwarded-Proto` y `X-Forwarded-For`; debe rechazar acceso directo al puerto local, fijar límites de cuerpo y tiempos de espera, y registrar errores sin tokens, cookies ni respuestas. Un gestor de procesos supervisa y reinicia el servidor. SQLite WAL y el directorio `content/` residen en almacenamiento persistente privado; `backups/` no comparte volumen de publicación web. Para múltiples instancias habría que sustituir o centralizar el limitador en memoria, controlar el planificador único y reevaluar SQLite. La prueba V0.3 usa **una instancia** de `ThreadingHTTPServer`, 128 conexiones simultáneas como máximo; sigue siendo una dependencia de biblioteca estándar para laboratorio, no un servidor de aplicación certificado para Internet. Antes del piloto real se debe seleccionar y probar una pila HTTPS operable en la infraestructura ya disponible, con escaneo de seguridad y políticas de reinicio.

El proxy sólo puede establecer `X-Forwarded-For` a partir de la dirección de conexión. Business acepta HTTPS únicamente con `--base https://dominio-aprobado --trusted-proxy` y escucha en 127.0.0.1. El certificado, dominio y alojamiento no están provistos. La URL permanente del QR no se debe emitir hasta fijar el dominio HTTPS. No se habilita CDN en V0.3: paquetes de juego privados requieren cookie y autorización por solicitud; el navegador recibe `private, max-age=0, must-revalidate` y ETag sólo tras validar la sesión. No se cachean credenciales, contexto ni estadísticas. Una CDN futura necesitaría una ruta de distribución con autorización corta y revisión explícita de revocación; nunca un ZIP público global.

## Preparación y migración

1. Detener el servicio V0.2 y crear/verificar snapshot, copiarlo fuera del host con un procedimiento cifrado aprobado. Ensayar restauración en otro directorio antes de tocar datos reales.
2. Ejecutar `python -m business.cli --db business/local.db init`. La migración V2→V3 agrega consentimiento explícito para avisos (apagado por defecto), controles de integridad y un índice de cola. La migración es transaccional y no convierte registros históricos en consentimiento.
3. Ejecutar `python -m business.cli --db business/local.db verify-content` al iniciar y diariamente fuera de horas pico. `import-content` valida el ZIP y su SHA-256. La entrega de cada recurso compara metadatos del archivo y vuelve a verificar SHA si cambian o cada cinco minutos; el snapshot vuelve a verificar todos los paquetes. Un error de integridad detiene el recurso, no sirve bytes alterados.
4. Importar exclusivamente el build oficial aprobado. Validar que la CSP `default-src 'self'; script-src 'self'; style-src 'self'` permita sus recursos y que no dependa de scripts ni estilos inline, `eval`, orígenes externos o `data:` de script. No relajar la política global. V3.3 no estaba en las ramas remotas consultadas el 8 de diciembre de 2026; V3.2 es histórico.
5. Crear usuario administrador con contraseña sólida, revisar permisos owner, CSRF y aislamiento, probar 40 teléfonos detrás de una IP y reintentos tras caída. El límite de intentos de login sigue separado; por IP hay un techo amplio, por slug/IP un límite de arranques y por sesión/IP uno de peticiones. Son parámetros iniciales de laboratorio, no umbrales calibrados con tráfico comercial.
6. Ensayar restauración tras pérdida del host en un directorio limpio, confirmar hash, sesiones, pagos, auditoría y paquetes. Probar con dos copias separadas y retención acordada. Los snapshots locales por sí solos no cubren pérdida del servidor. No se implementa copia externa automática ni cifrado de respaldos.
7. Probar Chrome/Safari móviles físicos, dimensiones 320/375/390, foco, teclado, QR, suspensión y continuidad. Revisar CSP con Engine oficial y medir la carga con infraestructura y tráfico representativos. Autorizar por separado el dominio, servidor, canal de recordatorios y despliegue.

## Avisos

`python -m business.cli --db business/local.db simulate-notices --ledger business/local-receipts.jsonl` sólo escribe recibos locales sin datos de contacto. Requiere `notice_consent` verdadero en el establecimiento; el valor por defecto es falso. La cola deduplica, reclama con lease y reintenta. Este adaptador marca avisos como entregados **en la simulación**, de modo que se usa únicamente con datos de prueba. No hay transporte real ni consentimiento legal verificado por esta aplicación. Un canal gratuito futuro exige aprobación, gestión de credenciales, opt-out, idempotencia del proveedor, privacidad y seguimiento de fallos.

## Reversión

Conservar snapshot previo, detener proceso y restaurar con `restore-snapshot --yes`, comprobar `verify-content` y smoke test. Las versiones de Engine son inmutables y las partidas existentes fijan su release. Revertir una release impide nuevos inicios de ella. Si se vuelve a V0.2 con una base migrada a V3, V0.2 debe utilizar una copia anterior: rechaza un esquema más nuevo.
