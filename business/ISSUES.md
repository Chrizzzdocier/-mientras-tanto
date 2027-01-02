# Incidencias abiertas · V0.1.1

| ID | Prioridad | Estado y evidencia | Siguiente paso |
| --- | --- | --- | --- |
| B-01 | Alta | Recordatorios se generan y deduplican en outbox y panel, pero no se envían por ningún canal. | Integrar transporte consentido y probar reintentos antes de operación real. |
| B-02 | Alta | El servidor sólo atiende loopback y no sirve archivos del Engine; QR local no abre desde otro teléfono. | Acordar dominio HTTPS y despliegue experimental privado, con aprobación previa. |
| B-03 | Alta | Prueba Playwright intentada: lanzador Chromium sin `/usr/lib/chromium/chromium`; no hay evidencia visual de 320/375/390 ni dispositivo físico. | Ejecutar `browser_smoke.py` con Chromium completo, capturas y pruebas táctiles. |
| B-04 | Media | Sin límites de peticiones, bloqueo temporal de inicio de sesión ni prueba de pentesting. | Añadir controles de abuso y revisión de seguridad antes de exposición pública. |
| B-05 | Media | El directorio muestra las primeras 100 filas; filtro de estado se aplica al resultado paginado. | Añadir paginación y filtrado SQL por estado para 200/1000 establecimientos. |
| B-06 | Media | Hay listado de las 100 versiones recientes, pero faltan paginación y edición visual de preferencias por restaurante. | Añadir paginación de releases y preferencias, validar con operadores. |
| B-07 | Media | La restauración se probó por API de copia, pero no se ejecutó un simulacro de caída/restore con datos reales. | Simular recuperación completa en un entorno aislado. |
| B-08 | Baja | La interfaz usa recuperación de sesión de 30 minutos; el estado exacto de acertijos queda a cargo de Engine. | Integrar y probar el contrato con la rama oficial de Engine. |
