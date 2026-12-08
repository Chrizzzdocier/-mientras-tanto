# Mientras Tanto Business V0.1.1 · laboratorio local

Módulo independiente del Engine. No altera `preview/`, `engine/` ni la publicación existente. Implementa suscripciones locales de $300 MXN por establecimiento/mes con pagos confirmados manualmente, QR permanente, autorización por servidor, catálogo versionado y panel de operaciones. No cobra ni factura.

## Ejecución

Requiere Python 3.11+; el generador QR BSD está incluido en `vendor/`. Desde la raíz del repositorio:

```bash
python -m business.cli --db business/local.db init
python -m business.cli --db business/local.db user --email admin@ejemplo.local
python -m business.cli --db business/local.db serve --port 8008 --base http://127.0.0.1:8008
```

La contraseña se solicita sin mostrarla y debe tener al menos 12 caracteres. Abrir `http://127.0.0.1:8008/admin/`. La base SQLite `local.db` y sus archivos WAL no se deben incluir en Git ni en el ZIP. Para una cuenta de propietario, primero crea el establecimiento en el panel y toma su ID en el detalle de API o la respuesta de creación; ejecuta `user --role owner --restaurant ID --email ...`.

El servidor escucha **sólo en loopback** para la prueba local. La URL QR de `127.0.0.1` no sirve en un teléfono diferente: para una prueba física se requiere una URL HTTPS real que apunte a una instancia autorizada, además de la revisión de seguridad y publicación. No imprimas QR del laboratorio. El slug del QR se mantiene estable al renovar, suspender o reactivar. Una futura migración de dominio debe conservar el redirect permanente `/r/<slug>`.

## Operación diaria

1. Crear restaurante y descargar QR PNG o SVG. Registrar efectivo o transferencia confirmada con una referencia única; cada pago de $300 MXN añade un mes calendario local. Los pagos repetidos con la misma referencia son idempotentes.
2. Ver en el panel estados activo, pendiente, gracia, vencido, suspendido y cancelado, avisos en cola e historial. Editar plazo de gracia (0–30 días) y antelación de aviso (0–30 días). El valor inicial es 3/5 días.
3. Programar juegos/versiones con ruta `/engine/v3/?case=ID`. Sólo versiones vigentes aparecen; la rotación semanal es determinista por establecimiento. Revertir una versión bloquea partidas nuevas y conserva su referencia en el historial.
4. Suspender, reactivar, cancelar de inmediato o al final del periodo. La suspensión y cancelación inmediata impiden tanto partidas nuevas como reanudar sesiones. Una interrupción normal conserva la partida hasta 30 minutos y el cliente guarda su token en ese dispositivo.
5. Revisar avisos automáticos en el panel. `tick` se ejecuta cada minuto y genera avisos deduplicados al entrar en ventana previa, gracia y vencimiento. **No se envían emails/SMS**: la entrega externa queda pendiente de una integración consentida. Las confirmaciones de pago siguen siendo manuales.

## Copia y restauración

```bash
python -m business.cli --db business/local.db backup --output copia-2027-01.db
# detener el servidor antes de restaurar
python -m business.cli --db business/local.db restore --input copia-2027-01.db --yes
```

La restauración verifica integridad, conserva copia previa y reemplaza la base. Evita compartir copias porque contienen contactos y hashes de contraseña. La migración actual usa `PRAGMA user_version=1`; versiones posteriores deben añadir migraciones incrementales, sin recrear tablas ni borrar datos.

## Pruebas

```bash
python -m unittest discover -s business/tests -v
node --test business/reference/*.test.mjs
python -m business.tests.load_probe
python -m business.tests.browser_smoke
```

`browser_smoke` requiere un Chromium real instalado y Playwright; en este entorno el lanzador `/usr/bin/chromium` no tiene binario y la prueba terminó antes de abrir la página. El script queda reproducible en una máquina con Chromium. Los 22 ensayos Node son el material de referencia original; los ensayos Python verifican el nuevo servidor y no sustituyen pruebas en dispositivos físicos.

## Seguridad y datos

Sesiones de operador con cookie HttpOnly/SameSite, scrypt, CSRF, control de roles, consultas parametrizadas y separación por restaurante. El QR no contiene credenciales. Los eventos admiten solamente identificador, tipo, dificultad, segundos activos y fecha; nunca respuestas, nombres o texto libre de comensales. El almacenamiento del navegador conserva sólo el token de partida para recuperación y una cola breve de eventos. No se recopila información íntima. Antes de usarlo fuera de loopback faltan HTTPS, endurecimiento de despliegue, límites de peticiones, revisión de permisos, respaldo programado y prueba real de navegadores/dispositivos.

## Interfaces futuras

Contratación pública, pasarela, cobro con tarjeta, facturación y captación se añaden como adaptadores de pedidos, pagos y notificación: nunca se activan por defecto ni se simulan como cobros reales. El contrato de Engine está en `ENGINE_CONTRACT.md`.
