# Contrato Business ↔ Engine V0.2

Engine V3.2 adjunto es referencia histórica. Cuando el build **oficial** más reciente esté disponible, importa su ZIP aprobado y valida sus rutas y almacenamiento. Business no cambia ni duplica el motor de aventuras.

| Acción | Contrato | Garantía |
| --- | --- | --- |
| Catálogo | `GET /api/public/{slug}` | Todos los juegos elegibles, `featuredIds` rotativos, categorías y versión. En HTTPS sólo paquetes importados. |
| Ruleta | `POST /api/public/{slug}/roulette` con categoría opcional, personas y minutos | Mismo universo elegible que el catálogo; registra uso agregado. |
| Inicio | `POST /api/public/{slug}/sessions` con `gameId` | Valida pago/estado, fija versión, devuelve ID/token y ruta protegida; emite cookie de partida. |
| Continuidad | `GET /api/sessions/{id}` con `Authorization: Bearer` | Renueva autorización acotada, devuelve `accessMode` (`normal` o `completion_only`). |
| Contenido | `GET /play/{id}/index.html` y recursos relativos | Cookie HttpOnly y hash del paquete; se exige autorización en cada lectura. |
| Contexto Engine | `GET /play/{id}/context` | ID de juego, versión, modo y vencimiento, usando cookie. |
| Telemetría Engine | `POST /play/{id}/events` con `{events:[{id,type,at,difficulty?,activeSeconds?}]}` | Idempotente por ID, confirma `acknowledgedIds`; sin respuestas ni texto libre. |

`static/engine-adapter.js` ofrece `connectBusinessSession()` para que el Engine autorizado registre inicio, pausa, reanudación, pistas y finalización; mantiene una cola local por sesión. La integración efectiva del build oficial requiere conectar sus hooks de ciclo de vida a esta interfaz y probar recuperación exacta de su estado narrativo. Business sólo conserva autorización y telemetría mínima.

El token de Business nunca debe aparecer en una URL ni dentro del paquete importado. El contenido ya descargado no puede borrarse retroactivamente del dispositivo; una revocación impide nuevas solicitudes, reanudación y envío de eventos. Los paquetes se identifican por SHA-256, se sirven sin mutación y permanecen disponibles para sesiones ya iniciadas incluso tras rollback. Las rutas históricas sin paquete existen sólo para el laboratorio local.

## Adenda V0.3

El build oficial debe importar `static/engine-adapter.js` desde el mismo origen y usar `connectBusinessSession()`. Sus eventos agregados se escriben por ID en claves locales separadas, idempotentes en servidor. El estado narrativo, inventario y mecanismos permanecen exclusivamente en Engine; Business no los almacena ni comparte partidas entre dispositivos. Si el navegador pierde el permiso de almacenamiento, el cliente QR lo advierte y mantiene sólo la memoria de la pestaña; Engine puede consultar `persistent()` en el adaptador para mostrar el mismo aviso. Tras expiración se conservan eventos sin confirmar para conciliación manual; no se contabilizan como finalizados ni se aceptan a posteriori sin renovar autorización. Cada recurso se autoriza con cookie HttpOnly y se revalida. Se debe ensayar CSP sin inline scripts/styles con el build oficial y sus hooks de pausa/reanudación. La rama V3.3 oficial no estaba disponible en GitHub al consultar el 8 de diciembre de 2026: los tests actuales usan un fixture mínimo, sin validar estado narrativo real.
