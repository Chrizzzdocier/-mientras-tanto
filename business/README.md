# Mientras Tanto Business V0.2 · desarrollo local

Componente comercial independiente de Engine. Administra establecimientos por $300 MXN/mes con pagos manuales de efectivo y transferencia. El tratamiento del IVA sigue pendiente de decisión; no procesa cobros ni factura. Esta rama no publica ni sustituye versiones existentes.

## Iniciar el laboratorio

Python 3.11+ y Node.js para las pruebas de referencia. Desde la raíz del repositorio:

```bash
python -m business.cli --db business/local.db init
python -m business.cli --db business/local.db user --email admin@ejemplo.local
python -m business.cli --db business/local.db serve --port 8008 --base http://127.0.0.1:8008 --backup-dir business/backups
```

La contraseña se solicita sin mostrarla. Abre `http://127.0.0.1:8008/admin/` en la misma computadora. El servidor sólo escucha en loopback. El QR local no abre desde un teléfono ajeno; nunca imprimas un QR `127.0.0.1` para un restaurante. La URL definitiva requiere HTTPS y revisión previa. Datos SQLite, contenido y respaldos se excluyen de Git.

## Alta, cobro y excepciones

Crea un establecimiento, descarga QR PNG/SVG y registra un pago únicamente tras confirmarlo fuera del sistema. Una referencia única registra $300 MXN y suma un mes calendario según `America/Monterrey`. Un duplicado idéntico no vuelve a cobrar el periodo. Puedes editar gracia (0–30 días), aviso previo (0–30), suspender, reactivar, cancelar al cierre o inmediatamente. Reversa **sólo el último pago** con motivo auditado; un pago anterior requiere revisión manual para no alterar periodos posteriores. El panel filtra antes de paginar, muestra 50 filas por página y permite lotes de 50. El propietario tiene acceso de lectura a su establecimiento.

El planificador se ejecuta una vez por minuto y crea avisos previos, de gracia y vencimiento con deduplicación. La cola tiene reclamaciones atómicas, vencimiento de reclamación y reintentos exponenciales. Ningún transporte real está configurado: el panel muestra avisos y errores del planificador. Un adaptador futuro debe usar `dedupe_key` al enviar, porque una caída después de enviar y antes de confirmar puede causar un segundo intento.

## Contenido y sesiones

Importa un **build aprobado** del Engine como ZIP con `index.html` en la raíz y archivos relativos. No uses el Engine V3.2 histórico como publicación oficial:

```bash
python -m business.cli --db business/local.db import-content --zip build-engine-aprobado.zip
```

Anota el SHA-256 resultante y programa un juego/version en el panel con ese hash. El paquete se copia sin cambios a `business/content/<hash>.zip`; el servidor verifica su hash al importar, ante cambios del archivo y periódicamente; cada recurso requiere autorización. Cada partida fija una versión y accede a `/play/<sesión>/index.html` mediante cookie HttpOnly emitida al iniciar. Una reversión bloquea nuevos inicios de esa versión y mantiene el paquete para partidas en curso. Los releases antiguos con ruta `/engine/v3/` se conservan para laboratorio, pero **no se anuncian ni inician en modo HTTPS experimental**.

Las sesiones se renuevan mediante acceso o eventos hasta 30 minutos de inactividad, con máximo absoluto de dos horas. Una suspensión comercial impide nuevos inicios y permite terminar sesiones previas por hasta 30 minutos desde la suspensión; vencimiento automático aplica una ventana equivalente. `revoke` y cancelación inmediata bloquean de inmediato. El cliente conserva token y eventos por sesión en almacenamiento local; sólo retira un evento tras recibir confirmación de su ID. Las colas vencidas quedan marcadas para conciliación, sin borrado silencioso. Engine debe guardar el estado jugable exacto; Business no almacena respuestas.

## Respaldo y restauración

Activa `--backup-dir` para snapshots diarios verificados de SQLite **y paquetes inmutables**, con conservación de los 14 snapshots más recientes. También puedes ejecutar:

```bash
python -m business.cli --db business/local.db snapshot --output copia.zip
# detener el servidor antes de restaurar
python -m business.cli --db business/local.db restore-snapshot --input copia.zip --yes
python -m business.cli --db business/local.db purge-events --days 90
```

La restauración comprueba hashes e integridad de SQLite y guarda copia previa si existe. `purge-events` es optativo y elimina eventos agregados y usos de ruleta anteriores al plazo indicado. Las preferencias, pagos y auditorías permanecen. La migración V1→V2 se aplica en transacción y conserva los datos; antes de migrar una base real, crea snapshot y prueba restauración.

## Verificación

```bash
python -m unittest discover -s business/tests -v
node --test business/reference/*.test.mjs business/tests/session-store.test.mjs
python -m business.tests.load_probe_v02
python -m business.tests.browser_smoke
```

Los resultados están en `TEST_REPORT_V02.md` y `LOAD_RESULTS_V02.json`. El navegador real sigue pendiente porque el lanzador Chromium instalado carece del binario. Ninguna prueba de dispositivo físico ni integración con el Engine V3.3 oficial fue ejecutada.

## Seguridad y privacidad

Cookie de operador HttpOnly/SameSite, hash scrypt, CSRF, origen configurado, JSON obligatorio, controles por rol y establecimiento, límite temporal de login y solicitudes, validación de filtros y rutas, paquetes por hash, autorización por sesión. Las métricas aceptan sólo tipo, dificultad, segundos activos y fecha, sin texto ni respuestas de jugadores. El token del comensal queda en su dispositivo para recuperación. Para el experimento HTTPS, sigue `DEPLOY_EXPERIMENTAL.md`; el servidor HTTP de laboratorio no debe abrirse a internet.

## Avance V0.3 para piloto privado (sin despliegue)

La migración incremental V2→V3 introduce consentimiento explícito de avisos apagado por defecto e índice para la cola. El panel muestra alertas agrupadas, páginas de diez avisos y confirmación antes de registrar un pago. El adaptador `simulate-notices` guarda exclusivamente recibos locales; no envía mensajes. El guardado de eventos usa claves independientes por evento para evitar que dos pestañas sobrescriban la cola. La autorización de recursos continúa en cada GET sin actualizar la sesión; contexto y eventos sí renuevan la ventana de inactividad. El ZIP se verifica al importar, cuando cambian sus metadatos, cada cinco minutos y mediante `verify-content`; las respuestas privadas requieren revalidación. Las pruebas de carga mixta y las limitaciones constan en `TEST_REPORT_V03.md` y el procedimiento en `DEPLOY_PILOT_V03.md`. Ningún build oficial posterior a Engine V3.2 se halló en las ramas remotas consultadas, por lo que la integración final y CSP permanecen pendientes.
