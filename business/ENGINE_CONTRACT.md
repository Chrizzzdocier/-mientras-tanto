# Contrato Business ↔ Engine V0.1.1

Business conserva establecimientos, estado, catálogo y partidas. Engine conserva contenido, mecánicas, estado narrativo y recuperación exacta. La ruta de un release (`/engine/v3/?case=ER05`) es un identificador de integración, no contenido alojado por Business.

| Operación | Solicitud | Respuesta / regla |
| --- | --- | --- |
| catálogo | `GET /api/public/{slug}` | nombre, estado, juegos elegibles versionados; se omite contacto |
| ruleta | `POST /api/public/{slug}/roulette` `{players,max_minutes,category?}` | ID elegido entre juegos elegibles; recuento agregado |
| iniciar | `POST /api/public/{slug}/sessions` `{gameId}` | ID, token, versión, ruta, vencimiento; el servidor verifica vigencia |
| recuperar | `GET /api/sessions/{id}` `Authorization: Bearer {token}` | versión/ruta fija mientras esté vigente y autorizado |
| eventos | `POST /api/sessions/{id}/events` `{events:[{id,type,at,difficulty?,activeSeconds?}]}` | conteo aceptado; lote idempotente; sin respuestas del jugador |

El Engine debe conservar su propio estado jugable por aventura y dificultad, asociado a su identificador local de sesión, sin guardar secretos en URL. El token del cliente queda en su dispositivo. Tras desconexión, reintenta los eventos con el mismo ID y recupera la versión fija. Business no conoce la solución de un acertijo. Una suspensión o cancelación inmediata revoca el acceso al reanudar. El adaptador de muestra `static/engine-adapter.js` reporta únicamente eventos permitidos; requiere integración posterior con Engine en una misma origen HTTPS o un contrato de red revisado.

Los release IDs y versiones permanecen en SQLite para partidas y reversión; `rollback` desactiva nuevos inicios de esa versión. La rotación semanal limita a tres juegos visibles y considera preferencias por restaurante. La selección por categoría, jugadores y minutos no altera el motor narrativo.
