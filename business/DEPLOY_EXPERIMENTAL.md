# Ruta HTTPS experimental · pendiente de aprobación

Esta es una preparación técnica; **no se creó infraestructura ni se desplegó**.

1. Definir dominio HTTPS estable para `/r/<slug>` antes de imprimir QR. Asegurar redirección permanente al cambiar dominio.
2. Seleccionar servidor propio autorizado con almacenamiento persistente para SQLite, `content/` y snapshots. Restringir Business a `127.0.0.1`; el proxy HTTPS debe ser el único punto de entrada y quitar cabeceras `X-Forwarded-*` aportadas por clientes antes de crear las propias.
3. Terminar TLS en el proxy, enviar `Host` del dominio y `X-Forwarded-Proto: https` al puerto local. Arrancar con `serve --base https://dominio-aprobado --trusted-proxy --backup-dir /ruta/persistente/backups`. Verificar que la cookie incluye `Secure`, que orígenes distintos son rechazados, CSRF, límites y roles. El servidor rechaza modo HTTPS sin la marca explícita de proxy confiable.
4. Importar únicamente un build firmado/revisado del Engine oficial y publicar un release con su hash. Probar acceso protegido directo, partida, pausa, desconexión, continuidad, rollback y revocación. Guardar cualquier estado del juego en el Engine según su contrato; Business no lo reconstruye.
5. Simular caída y restaurar snapshot en entorno separado; comparar hashes y partidas. Supervisar `scheduler_errors`, outbox con reintentos y espacio libre. Establecer responsable de pagos manuales y conciliación antes de contactar establecimientos.
6. Ejecutar navegador real en 320/375/390 px y escritorio, más teléfonos físicos y red móvil, revisión de seguridad independiente y autorización de publicación. Sólo después abrir acceso experimental privado; la operación comercial requerirá evaluación adicional.

La aplicación usa `http.server` de Python con procesos locales y control en memoria de peticiones. Esto no es una certificación de seguridad pública ni un SLA. Para uso real se debe revisar el servidor HTTP, el proxy, abuso distribuido, monitoreo, respaldo fuera del equipo y retención. No existe adaptador de SMS/correo activado. La facturación, pasarela y contratación web siguen aplazadas.
